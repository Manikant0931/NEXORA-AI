
import Button from '../components/ui/Button';
import React, { useState, useRef } from 'react';
import { Upload, Download, RefreshCw, Layers, ShieldCheck, HelpCircle } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import toast from 'react-hot-toast';
import axios from 'axios';
import { API_BASE_URL, logApiFailure } from '../config/api';
import { useAuth } from '@clerk/clerk-react';

const RemoveBackground = () => {
  const { getToken } = useAuth();
  
  const [selectedImage, setSelectedImage] = useState(null);
  const [processedImage, setProcessedImage] = useState(null);
  const [loading, setLoading] = useState(false);
  const [dragActive, setDragActive] = useState(false);
  
  // Real-time canvas segmenter state
  const [threshold, setThreshold] = useState(30);
  const [bgColorKey, setBgColorKey] = useState({ r: 255, g: 255, b: 255 }); // Defaults to White background keying
  
  const fileInputRef = useRef(null);
  
  const handleDrag = (e) => {
    e.preventDefault();
    e.stopPropagation();
    if (e.type === "dragenter" || e.type === "dragover") {
      setDragActive(true);
    } else if (e.type === "dragleave") {
      setDragActive(false);
    }
  };

  const handleDrop = (e) => {
    e.preventDefault();
    e.stopPropagation();
    setDragActive(false);
    
    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      processFile(e.dataTransfer.files[0]);
    }
  };

  const handleFileChange = (e) => {
    if (e.target.files && e.target.files[0]) {
      processFile(e.target.files[0]);
    }
  };

  const processFile = (file) => {
    if (!file.type.startsWith('image/')) {
      toast.error('Please upload a valid image file (PNG, JPG, etc.)');
      return;
    }
    
    const reader = new FileReader();
    reader.onload = (event) => {
      setSelectedImage(event.target.result);
      setProcessedImage(null);
      
      // Auto detect background color from corners once loaded
      detectBackgroundColor(event.target.result);
    };
    reader.readAsDataURL(file);
  };

  const detectBackgroundColor = (dataUrl) => {
    const img = new window.Image();
    img.src = dataUrl;
    img.onload = () => {
      const canvas = document.createElement('canvas');
      const ctx = canvas.getContext('2d');
      canvas.width = 100;
      canvas.height = 100;
      ctx.drawImage(img, 0, 0, 100, 100);
      
      // Sample pixel at top left corner (0,0) to guess background color
      const pixel = ctx.getImageData(5, 5, 1, 1).data;
      setBgColorKey({ r: pixel[0], g: pixel[1], b: pixel[2] });
    };
  };

  const removeBackgroundLocally = () => {
    return new Promise((resolve) => {
      const img = new window.Image();
      img.src = selectedImage;
      img.onload = () => {
        const canvas = document.createElement('canvas');
        const ctx = canvas.getContext('2d');
        canvas.width = img.naturalWidth;
        canvas.height = img.naturalHeight;
        
        ctx.drawImage(img, 0, 0);
        
        const imgData = ctx.getImageData(0, 0, canvas.width, canvas.height);
        const data = imgData.data;
        
        const targetR = bgColorKey.r;
        const targetG = bgColorKey.g;
        const targetB = bgColorKey.b;
        
        // Loop through all pixels and key out the background color
        for (let i = 0; i < data.length; i += 4) {
          const r = data[i];
          const g = data[i+1];
          const b = data[i+2];
          
          // Calculate distance in color space
          const dist = Math.sqrt(
            Math.pow(r - targetR, 2) +
            Math.pow(g - targetG, 2) +
            Math.pow(b - targetB, 2)
          );
          
          if (dist < threshold) {
            data[i + 3] = 0; // Set alpha to 0 (fully transparent)
          }
        }
        
        ctx.putImageData(imgData, 0, 0);
        resolve(canvas.toDataURL('image/png'));
      };
    });
  };

  const handleRemoveBackground = async () => {
    if (!selectedImage) {
      toast.error('Please upload an image first!');
      return;
    }

    setLoading(true);
    const toastId = toast.loading('Removing the sampled background color…');

    try {
      const token = await getToken();
      // Contact backend to register the background removal attempt
      const response = await axios.post(
        `${API_BASE_URL}/api/ai/remove-background`,
        { image: selectedImage },
        { headers: { Authorization: `Bearer ${token}` } }
      );

      if (response.data.success) {
        // High fidelity real-time transparency process locally
        const processedUrl = await removeBackgroundLocally();
        setProcessedImage(processedUrl);
        toast.success('Background color removed.', { id: toastId });
      } else {
        toast.error(response.data.message || 'Background removal failed', { id: toastId });
      }
    } catch (error) {
      logApiFailure('Background removal request failed:', error);
      toast.error('The service is unavailable. Applying the local color-key removal instead.', { id: toastId });
      // Local fallback in case server fails
      const processedUrl = await removeBackgroundLocally();
      setProcessedImage(processedUrl);
    } finally {
      setLoading(false);
    }
  };

  const triggerFileSelect = () => {
    fileInputRef.current?.click();
  };

  const downloadProcessed = () => {
    if (!processedImage) return;
    const link = document.createElement('a');
    link.href = processedImage;
    link.download = 'nexora-ai_no_bg.png';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    toast.success("Downloaded transparent PNG!");
  };

  const resetUpload = () => {
    setSelectedImage(null);
    setProcessedImage(null);
  };

  return (
    <div className='w-full'>
      <motion.div 
        initial={{ opacity: 0, y: -20 }}
        animate={{ opacity: 1, y: 0 }}
        className="mb-8"
      >
        <h1 className="flex items-center gap-3 font-outfit text-3xl font-semibold text-[var(--foreground)]">
          <span className="tool-badge-neutral grid h-11 w-11 place-items-center rounded-xl">
            <Layers aria-hidden="true" className="h-5 w-5" />
          </span>
          Remove background
        </h1>
        <p className="mt-2 text-sm text-[var(--muted)]">
          Upload an image and tune the sampled-color threshold. Removal runs in your browser.
        </p>
      </motion.div>

      <div className="flex min-h-[560px] flex-col items-stretch gap-5 lg:flex-row">
        
        <motion.div 
          initial={{ opacity: 0, x: -30 }}
          animate={{ opacity: 1, x: 0 }}
          transition={{ duration: 0.5 }}
          className="glass-card flex w-full flex-col justify-between rounded-2xl p-5 text-[var(--foreground)] sm:p-6 lg:w-1/2"
        >
          <div>
            <div className="mb-5 flex items-center justify-between border-b border-[var(--border)] pb-4">
              <h2 className="text-base font-semibold text-[var(--foreground)]">Source image</h2>
              <span className="text-xs text-[var(--muted)]">JPG · PNG · WEBP</span>
            </div>

            <div 
              onDragEnter={handleDrag} 
              onDragOver={handleDrag} 
              onDragLeave={handleDrag} 
              onDrop={handleDrop}
              onClick={!selectedImage ? triggerFileSelect : undefined}
              onKeyDown={(event) => {
                if (!selectedImage && (event.key === 'Enter' || event.key === ' ')) {
                  event.preventDefault();
                  triggerFileSelect();
                }
              }}
              role={!selectedImage ? 'button' : undefined}
              tabIndex={!selectedImage ? 0 : undefined}
              aria-label={!selectedImage ? 'Choose an image to remove its background' : undefined}
              className={`relative flex min-h-[280px] max-h-[400px] flex-col items-center justify-center overflow-hidden rounded-2xl border-2 border-dashed p-6 transition-all sm:min-h-[320px] ${
                selectedImage ? 'cursor-default' : 'cursor-pointer focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-slate-500'
              } ${
                dragActive
                  ? 'border-slate-500 bg-[var(--surface-raised)]'
                  : 'border-[var(--border)] bg-[var(--surface-subtle)] hover:border-slate-400'
              }`}
            >
              <input 
                ref={fileInputRef}
                type="file" 
                className="hidden" 
                accept="image/*" 
                onChange={handleFileChange}
              />
              
              <AnimatePresence mode="wait">
                {selectedImage ? (
                  <motion.div 
                    key="uploaded"
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    className="relative flex h-full w-full items-center justify-center"
                  >
                    <img 
                      src={selectedImage} 
                      alt="Uploaded Source" 
                      className="max-h-[280px] max-w-full rounded-xl border border-[var(--border)] object-contain shadow-lg"
                    />
                    <Button
                      onClick={(e) => { e.stopPropagation(); resetUpload(); }}
                      variant="secondary"
                      className="absolute right-2 top-2 rounded-lg px-3 py-1.5 text-xs font-semibold"
                    >
                      Remove image
                    </Button>
                  </motion.div>
                ) : (
                  <motion.div 
                    key="empty"
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    className="flex flex-col items-center gap-4 text-center text-[var(--muted)]"
                  >
                    <div className="tool-badge-neutral grid h-14 w-14 place-items-center rounded-2xl">
                      <Upload aria-hidden="true" className="h-6 w-6" />
                    </div>
                    <div>
                      <p className="text-sm font-medium text-[var(--foreground)]">
                        Drop an image here or <span className="font-semibold underline underline-offset-2">browse files</span>
                      </p>
                      <p className="mt-1 text-xs text-[var(--muted)]">PNG, JPG, WEBP, or HEIC</p>
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>

            {selectedImage && (
              <motion.div 
                initial={{ opacity: 0, y: 15 }}
                animate={{ opacity: 1, y: 0 }}
                className="mt-5 space-y-4 rounded-xl border border-[var(--border)] bg-[var(--surface-subtle)] p-4"
              >
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[var(--muted)]">
                  <span className="flex items-center gap-1.5 font-semibold">
                    <ShieldCheck aria-hidden="true" className="h-3.5 w-3.5" />
                    Sampled background color
                  </span>
                  <span className="rounded-md border border-[var(--border)] bg-[var(--surface-raised)] px-2 py-1 font-mono">
                    Key: RGB({bgColorKey.r}, {bgColorKey.g}, {bgColorKey.b})
                  </span>
                </div>
                
                <div className="space-y-2">
                  <div className="flex justify-between text-xs text-[var(--muted)]">
                    <span>Color threshold</span>
                    <span className="font-semibold text-[var(--foreground)]">{threshold}</span>
                  </div>
                  <input 
                    type="range" 
                    min="5" 
                    max="150" 
                    value={threshold} 
                    onChange={(e) => setThreshold(parseInt(e.target.value))}
                    aria-label="Color threshold"
                    className="h-1.5 w-full cursor-pointer appearance-none rounded-lg bg-[var(--surface-raised)] accent-slate-700"
                  />
                </div>
              </motion.div>
            )}
          </div>

          <Button
            variant="primary"
            onClick={handleRemoveBackground}
            disabled={loading || !selectedImage}
            className="mt-5 flex w-full items-center justify-center gap-2 rounded-xl py-3.5 text-sm font-semibold"
          >
            {loading ? (
              <>
                <RefreshCw className="w-5 h-5 animate-spin" />
                Keying out backdrop...
              </>
            ) : (
              <>
                <Layers aria-hidden="true" className="h-5 w-5" />
                Remove Background
              </>
            )}
          </Button>
        </motion.div>

        <motion.div 
           initial={{ opacity: 0, x: 30 }}
           animate={{ opacity: 1, x: 0 }}
           transition={{ duration: 0.5, delay: 0.2 }}
           className="glass-card flex w-full flex-col justify-between overflow-hidden rounded-2xl text-[var(--foreground)] lg:w-1/2"
        >
          <div className="z-10 flex items-center justify-between gap-3 border-b border-[var(--border)] bg-[var(--surface)] px-5 py-4 sm:px-6">
            <div className="flex items-center gap-3">
              <div className="tool-badge-neutral grid h-8 w-8 place-items-center rounded-lg">
                 <Layers aria-hidden="true" className="h-4 w-4" />
              </div>
              <h2 className="text-base font-semibold text-[var(--foreground)]">Preview</h2>
            </div>
            {processedImage && (
              <Button
                onClick={downloadProcessed} 
                variant="secondary"
                className="inline-flex items-center gap-2 rounded-lg px-3 py-2 text-xs font-semibold sm:text-sm"
              >
                <Download aria-hidden="true" className="h-4 w-4" />
                Download PNG
              </Button>
            )}
          </div>

          <div className="transparency-grid relative flex min-h-[320px] flex-1 flex-col items-center justify-center overflow-hidden p-6 sm:min-h-[380px]">
             <AnimatePresence mode="wait">
                {loading ? (
                  <motion.div 
                     key="loading"
                     initial={{ opacity: 0 }}
                     animate={{ opacity: 1 }}
                     exit={{ opacity: 0 }}
                     className="z-10 flex flex-col items-center gap-4 text-center"
                  >
                     <div className="h-10 w-10 animate-spin rounded-full border-[3px] border-[var(--border)] border-t-[var(--foreground)]" />
                     <p className="text-sm font-medium text-[var(--muted)]">Removing the sampled background color…</p>
                  </motion.div>
                ) : processedImage ? (
                  <motion.div 
                     key="content"
                     initial={{ opacity: 0, scale: 0.95 }}
                     animate={{ opacity: 1, scale: 1 }}
                     transition={{ duration: 0.5 }}
                     className="relative z-10 flex max-w-full items-center justify-center p-2"
                  >
                     <img 
                       src={processedImage} 
                       alt="Transparent PNG Output" 
                       className="max-h-[380px] max-w-full rounded-xl object-contain drop-shadow-[0_8px_24px_rgba(15,23,42,0.18)]"
                     />
                  </motion.div>
                ) : (
                  <motion.div 
                     key="empty"
                     initial={{ opacity: 0 }}
                     animate={{ opacity: 1 }}
                     className="z-10 flex h-full flex-col items-center justify-center gap-4 text-center"
                  >
                     <div className="tool-badge-neutral mb-1 grid h-16 w-16 place-items-center rounded-2xl">
                        <Layers aria-hidden="true" className="h-7 w-7" />
                     </div>
                     <div>
                       <h3 className="text-base font-semibold text-[var(--foreground)]">Your preview will appear here</h3>
                       <p className="mt-1 max-w-xs text-sm text-[var(--muted)]">
                         Upload an image, then remove its sampled background color.
                       </p>
                     </div>
                  </motion.div>
                )}
             </AnimatePresence>
          </div>
          
          <div className="flex items-center justify-center gap-2 border-t border-[var(--border)] bg-[var(--surface)] px-5 py-3 text-xs text-[var(--muted)] sm:px-6">
            <HelpCircle aria-hidden="true" className="h-3.5 w-3.5 shrink-0" />
            Adjust the threshold to refine the cutout edges.
          </div>
        </motion.div>
      </div>
    </div>
  );
};

export default RemoveBackground;
