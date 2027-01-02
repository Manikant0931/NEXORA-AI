import { clerkClient, getAuth } from "@clerk/express";
import { dbHelper, ensureDbReady } from "../services/dbHelper.js";
import { chatModel, createChatCompletion } from "../configs/openai.js";
import { consumeAiUsage } from "../middlewares/aiUsage.js";
import { isClerkUserAdmin } from "../middlewares/requireAdmin.js";
import { logUserActivity } from "../services/activityLogger.js";

const respondWithError = (res, error, action) => {
  const isAiConfigurationError = error?.code === 'AI_NOT_CONFIGURED';
  const isDatabaseUnavailable = error?.code === 'DATABASE_UNAVAILABLE';
  console.error(`${action} failed:`, error?.status ? `HTTP ${error.status}` : '', error?.code || error?.name || 'UNKNOWN_ERROR');
  return res.status(isAiConfigurationError || isDatabaseUnavailable ? 503 : 500).json({
    success: false,
    message: isAiConfigurationError
      ? 'AI generation is not configured on the server.'
      : isDatabaseUnavailable
        ? 'Persistent storage is unavailable; please try again later.'
        : 'The request could not be completed.'
  });
};

const getOptionalUserId = (req) => {
  try {
    return getAuth(req).userId || null;
  } catch {
    return null;
  }
};

// Helper to determine if current user is admin
const checkIsAdmin = async (userId) => {
  try {
    const user = await clerkClient.users.getUser(userId);
    return isClerkUserAdmin(user);
  } catch (err) {
    console.warn("Could not verify admin role from Clerk:", err?.code || err?.name || 'UNKNOWN_ERROR');
  }
  return false;
};

// Helper to get Author information from Clerk
const getAuthorDetails = async (userId) => {
  try {
    const user = await clerkClient.users.getUser(userId);
    return {
      name: user.fullName || `${user.firstName || ''} ${user.lastName || ''}`.trim() || "Nexora AI Author",
      image: user.imageUrl || "https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?w=100&h=100&fit=crop"
    };
  } catch (err) {
    return {
      name: "Nexora AI Author",
      image: "https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?w=100&h=100&fit=crop"
    };
  }
};

// --- CONTROLLER HANDLERS ---

// GET /api/blogs
export const getAllBlogs = async (req, res) => {
  try {
    await ensureDbReady();
    const { category, sort, search, tag } = req.query;
    const rawBlogs = await dbHelper.blogs.getAll({ category, sort, search, tag });
    const userId = getOptionalUserId(req);
    const isAdmin = userId ? await checkIsAdmin(userId) : false;

    const blogs = rawBlogs.map((b) => ({
      ...b,
      can_delete: Boolean(userId && (b.author_id === userId || isAdmin))
    }));
    
    // Fetch unique tags in the system for filtering
    const allTags = [...new Set(blogs.flatMap(b => b.tags || []))].slice(0, 15);

    res.json({ success: true, blogs, tags: allTags, isAdmin });
  } catch (error) {
    return respondWithError(res, error, "getAllBlogs");
  }
};

// GET /api/blogs/:id
export const getBlogById = async (req, res) => {
  try {
    await ensureDbReady();
    const { id } = req.params;
    const userId = getOptionalUserId(req);

    const blog = await dbHelper.blogs.getById(id);
    if (!blog) {
      return res.status(404).json({ success: false, message: "Blog not found" });
    }

    // Increment views
    await dbHelper.blogs.incrementViews(id);
    blog.views_count = (blog.views_count || 0) + 1;

    // Fetch details
    const comments = await dbHelper.comments.getByBlogId(id);
    const ratings = await dbHelper.ratings.getByBlogId(id);
    
    // Fetch related blogs (same category, sorted by latest, max 3)
    const allBlogs = await dbHelper.blogs.getAll({ category: blog.category });
    const related = allBlogs
      .filter(b => b.id !== blog.id)
      .slice(0, 3);

    // Check if liked and bookmarked
    const liked = await dbHelper.likes.hasLiked(id, userId);
    const bookmarked = await dbHelper.bookmarks.hasBookmarked(id, userId);

    res.json({
      success: true,
      blog,
      comments,
      ratings,
      related,
      liked,
      bookmarked
    });
  } catch (error) {
    return respondWithError(res, error, "getBlogById");
  }
};

// POST /api/blogs
export const createBlog = async (req, res) => {
  try {
    await ensureDbReady();
    const { userId } = req;
    const { title, thumbnail, description, content, category, tags } = req.body || {};

    if (!title || !content || !category) {
      return res.status(400).json({ success: false, message: "Title, content, and category are required." });
    }

    // Get author details
    const author = await getAuthorDetails(userId);

    const newBlog = await dbHelper.blogs.create({
      title,
      thumbnail: thumbnail || "https://images.unsplash.com/photo-1618005182384-a83a8bd57fbe?w=800&auto=format&fit=crop&q=80",
      description: description || title,
      content,
      category,
      tags: tags || [],
      author_id: userId,
      author_name: author.name,
      author_image: author.image
    });

    logUserActivity({
      userId,
      userName: author.name,
      module: "blog",
      action: `Published blog: ${String(title).slice(0, 80)}`,
      metadata: { category, resourceId: newBlog?.id || null },
      status: "success"
    });

    res.json({ success: true, blog: newBlog, message: "Blog posted successfully!" });
  } catch (error) {
    return respondWithError(res, error, "createBlog");
  }
};

// PUT /api/blogs/:id
export const updateBlog = async (req, res) => {
  try {
    const { id } = req.params;
    const { userId } = req;
    const { title, thumbnail, description, content, category, tags } = req.body || {};

    const blog = await dbHelper.blogs.getById(id);
    if (!blog) {
      return res.status(404).json({ success: false, message: "Blog not found" });
    }

    const isAdmin = await checkIsAdmin(userId);
    if (blog.author_id !== userId && !isAdmin) {
      return res.status(403).json({ success: false, message: "Forbidden: You are not the owner of this blog." });
    }

    const updatedBlog = await dbHelper.blogs.update(id, {
      title,
      thumbnail,
      description,
      content,
      category,
      tags
    });

    res.json({ success: true, blog: updatedBlog, message: "Blog updated successfully!" });
  } catch (error) {
    return respondWithError(res, error, "updateBlog");
  }
};

// DELETE /api/blogs/:id
export const deleteBlog = async (req, res) => {
  try {
    const { id } = req.params;
    const { userId } = req;

    const blog = await dbHelper.blogs.getById(id);
    if (!blog) {
      return res.status(404).json({ success: false, message: "Blog not found" });
    }

    const isAdmin = await checkIsAdmin(userId);
    if (blog.author_id !== userId && !isAdmin) {
      return res.status(403).json({ success: false, message: "Forbidden" });
    }

    await dbHelper.blogs.delete(id);
    res.json({ success: true, message: "Blog deleted successfully." });
  } catch (error) {
    return respondWithError(res, error, "deleteBlog");
  }
};

// POST /api/blogs/:id/like
export const likeBlog = async (req, res) => {
  try {
    const { id } = req.params;
    const { userId } = req;

    const blog = await dbHelper.blogs.getById(id);
    if (!blog) {
      return res.status(404).json({ success: false, message: "Blog not found" });
    }

    const result = await dbHelper.likes.toggle(id, userId);
    res.json({ success: true, ...result });
  } catch (error) {
    return respondWithError(res, error, "likeBlog");
  }
};

// POST /api/blogs/:id/bookmark
export const bookmarkBlog = async (req, res) => {
  try {
    const { id } = req.params;
    const { userId } = req;

    const blog = await dbHelper.blogs.getById(id);
    if (!blog) {
      return res.status(404).json({ success: false, message: "Blog not found" });
    }

    const result = await dbHelper.bookmarks.toggle(id, userId);
    res.json({ success: true, ...result });
  } catch (error) {
    return respondWithError(res, error, "bookmarkBlog");
  }
};

// GET /api/blogs/bookmarked
export const getBookmarkedBlogs = async (req, res) => {
  try {
    const { userId } = req;
    const blogs = await dbHelper.bookmarks.getBookmarkedBlogs(userId);
    res.json({ success: true, blogs });
  } catch (error) {
    return respondWithError(res, error, "getBookmarkedBlogs");
  }
};

// POST /api/blogs/:id/comments
export const addComment = async (req, res) => {
  try {
    const { id } = req.params;
    const { userId } = req;
    const { parent_id, content } = req.body || {};

    if (typeof content !== 'string' || !content.trim()) {
      return res.status(400).json({ success: false, message: "Comment content is required." });
    }

    if (!await dbHelper.blogs.getById(id)) {
      return res.status(404).json({ success: false, message: "Blog not found" });
    }

    const author = await getAuthorDetails(userId);

    const newComment = await dbHelper.comments.add(id, {
      parent_id,
      user_id: userId,
      author_name: author.name,
      author_image: author.image,
      content
    });

    logUserActivity({
      userId,
      userName: author.name,
      module: "comment",
      action: `Commented on blog #${id}`,
      metadata: { blogId: id, commentPreview: content.trim().slice(0, 140), resourceId: newComment?.id || null },
      status: "success"
    });

    res.json({ success: true, comment: newComment });
  } catch (error) {
    return respondWithError(res, error, "addComment");
  }
};

// DELETE /api/blogs/comments/:commentId
export const deleteComment = async (req, res) => {
  try {
    const { commentId } = req.params;
    const { userId } = req;

    const comments = await dbHelper.stats.getAllCommentsGlobal();
    const comment = comments.find(c => c.id === parseInt(commentId));
    if (!comment) {
      return res.status(404).json({ success: false, message: "Comment not found." });
    }

    const blog = await dbHelper.blogs.getById(comment.blog_id);
    const isAdmin = await checkIsAdmin(userId);

    // Can delete if owner of comment, owner of blog, or admin
    if (comment.user_id !== userId && (!blog || blog.author_id !== userId) && !isAdmin) {
      return res.status(403).json({ success: false, message: "Forbidden" });
    }

    await dbHelper.comments.delete(commentId);
    res.json({ success: true, message: "Comment deleted successfully." });
  } catch (error) {
    return respondWithError(res, error, "deleteComment");
  }
};

// POST /api/blogs/:id/rate
export const addRating = async (req, res) => {
  try {
    const { id } = req.params;
    const { userId } = req;
    const { rating, review } = req.body || {};
    const numericRating = Number(rating);

    if (!Number.isInteger(numericRating) || numericRating < 1 || numericRating > 5) {
      return res.status(400).json({ success: false, message: "Invalid rating. Must be between 1 and 5." });
    }
    if (!await dbHelper.blogs.getById(id)) {
      return res.status(404).json({ success: false, message: "Blog not found" });
    }

    const result = await dbHelper.ratings.add(id, {
      user_id: userId,
      rating: numericRating,
      review: review || ""
    });

    res.json({ success: true, ...result, message: "Review submitted successfully!" });
  } catch (error) {
    return respondWithError(res, error, "addRating");
  }
};

// POST /api/blogs/newsletter
export const newsletterSubscribe = async (req, res) => {
  try {
    const rawEmail = req.body?.email;
    const email = typeof rawEmail === 'string' ? rawEmail.trim().toLowerCase() : '';
    if (!email || email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return res.status(400).json({ success: false, message: "A valid email is required." });
    }
    await ensureDbReady();
    await dbHelper.subscribers.subscribe(email);
    res.json({ success: true, message: "Successfully subscribed to Nexora AI newsletter!" });
  } catch (error) {
    return respondWithError(res, error, "newsletterSubscribe");
  }
};

// GET /api/blogs/admin/stats
export const getAdminStats = async (req, res) => {
  try {
    const { userId } = req;
    const isAdmin = await checkIsAdmin(userId);
    if (!isAdmin) {
      return res.status(403).json({ success: false, message: "Unauthorized. Admin panel is restricted." });
    }

    await ensureDbReady();
    const stats = await dbHelper.stats.getAdminStats();
    const comments = await dbHelper.stats.getAllCommentsGlobal();
    const categories = await dbHelper.categories.getAll();
    const subscribers = await dbHelper.subscribers.getAll();
    const allBlogs = await dbHelper.blogs.getAll({});

    res.json({
      success: true,
      stats,
      comments,
      categories,
      subscribers,
      blogs: allBlogs
    });
  } catch (error) {
    return respondWithError(res, error, "getAdminStats");
  }
};

// POST /api/blogs/categories
export const createCategory = async (req, res) => {
  try {
    const { userId } = req;
    const name = req.body?.name?.trim();
    const isAdmin = await checkIsAdmin(userId);
    if (!isAdmin) {
      return res.status(403).json({ success: false, message: "Unauthorized" });
    }
    if (!name) {
      return res.status(400).json({ success: false, message: "Name is required." });
    }
    const cat = await dbHelper.categories.create(name);
    res.json({ success: true, category: cat });
  } catch (error) {
    return respondWithError(res, error, "createCategory");
  }
};

// DELETE /api/blogs/categories/:id
export const deleteCategory = async (req, res) => {
  try {
    const { id } = req.params;
    const { userId } = req;
    const isAdmin = await checkIsAdmin(userId);
    if (!isAdmin) {
      return res.status(403).json({ success: false, message: "Unauthorized" });
    }
    await dbHelper.categories.delete(id);
    res.json({ success: true, message: "Category deleted successfully." });
  } catch (error) {
    return respondWithError(res, error, "deleteCategory");
  }
};

// GET /api/blogs/categories
export const getCategories = async (req, res) => {
  try {
    const categories = await dbHelper.categories.getAll();
    res.json({ success: true, categories });
  } catch (error) {
    return respondWithError(res, error, "getCategories");
  }
};

// GET /api/blogs/author/list
export const getMyBlogs = async (req, res) => {
  try {
    const { userId } = req;
    const blogs = await dbHelper.blogs.getByAuthor(userId);
    res.json({ success: true, blogs });
  } catch (error) {
    return respondWithError(res, error, "getMyBlogs");
  }
};

// POST /api/blogs/ai/generate
export const generateBlogAI = async (req, res) => {
  try {
    const { topic, image } = req.body || {};

    if ((!topic || typeof topic !== 'string' || !topic.trim()) && !image) {
      return res.status(400).json({ success: false, message: "Provide either a topic or an image to generate blog contents." });
    }
    if (!await consumeAiUsage(req, res)) return;

    let completion;
    let systemPrompt = `You are a creative, professional writer for Nexora AI, a futuristic and modern AI-powered tech platform. 
Write a high-quality, engaging blog post. 
Return your response EXACTLY as a JSON object matching this structure:
{
  "title": "A captivating, SEO-optimized title",
  "description": "A snappy and interesting 2-sentence summary of the blog post",
  "content": "A detailed, rich, multi-paragraph blog article (at least 450 words) written in HTML. Include section headers <h2>, paragraph tags <p>, lists <ul>/<li>, and emphasis <strong> to make it beautiful and styled.",
  "category": "Suggested category (must be one of: AI & Machine Learning, Web Development, Design & UX, Technology Trends)",
  "tags": ["tag1", "tag2", "tag3", "tag4"]
}
Do NOT return any other text, markdown blocks, or headers like \`\`\`json. Return pure JSON output.`;

    if (image) {
      // Analyze image (base64) and topic
      console.log("Analyzing image and generating blog with AI...");
      
      // Clean base64 prefix
      let base64Data = image;
      let mimeType = "image/png";
      if (image.startsWith("data:")) {
        const parts = image.split(";base64,");
        mimeType = parts[0].split(":")[1];
        base64Data = parts[1];
      }

      completion = await createChatCompletion({
        model: chatModel,
        max_tokens: 3000,
        messages: [
          {
            role: "user",
            content: [
              {
                type: "text",
                text: `${systemPrompt}\n\nAdditional user prompt/topic description: ${topic || "Analyze this image and write a stunning blog post about it."}`
              },
              {
                type: "image_url",
                image_url: {
                  url: `data:${mimeType};base64,${base64Data}`
                }
              }
            ]
          }
        ]
      });
    } else {
      // Generate from text topic only
      console.log("Generating blog from text prompt with AI...");
      completion = await createChatCompletion({
        model: chatModel,
        max_tokens: 3000,
        messages: [
          {
            role: "user",
            content: `${systemPrompt}\n\nGenerate a blog post about this topic: "${topic}"`
          }
        ]
      });
    }

    let textResponse = completion.choices[0].message.content.trim();
    console.log("AI completion finished. Response length:", textResponse.length);

    // Strip markdown formatting if returned
    if (textResponse.startsWith("```json")) {
      textResponse = textResponse.substring(7);
    } else if (textResponse.startsWith("```")) {
      textResponse = textResponse.substring(3);
    }
    if (textResponse.endsWith("```")) {
      textResponse = textResponse.substring(0, textResponse.length - 3);
    }

    const blogJson = JSON.parse(textResponse.trim());
    res.json({ success: true, blog: blogJson });

  } catch (error) {
    return respondWithError(res, error, "generateBlogAI");
  }
};
