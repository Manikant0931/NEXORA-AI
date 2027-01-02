


import React, { useEffect, useState } from 'react';
import { Routes, Route, useLocation } from 'react-router-dom';
import { Toaster } from 'react-hot-toast';
import { useAuth } from '@clerk/clerk-react';
import Navbar from './components/Navbar';
import Chatbot from './components/Chatbot';
import ThemeToggle from './components/ThemeToggle';
import Plan from './components/Plan';
import Home from './pages/Home';
import Layout from './pages/Layout';
import Dashboard from './pages/Dashboard';
import WriteArticle from './pages/WriteArticle';
import BlogTitles from './pages/BlogTitles';
import GenerateImages from './pages/GenerateImages';
import RemoveBackground from './pages/RemoveBackground';
import DescribeProblem from './pages/DescribeProblem'
import Flowchart from './pages/Flowchart'
import ReviewResume from './pages/ReviewResume'
import Community from './pages/Community'
import About from './pages/About'
import CodeFlow, { CodeFlowMarketing } from './pages/CodeFlow';
import SharedRooms from './pages/SharedRooms';
import Blogs from './pages/Blogs';
import BlogDetailsPage from './pages/BlogDetailsPage';
import BlogEditor from './pages/BlogEditor';
import AdminDashboard from './pages/AdminDashboard';
import SignUpPage from './pages/SignUpPage';
import Documentation from './pages/Documentation';
import Status from './pages/Status';

const App = ({ theme }) => {
  const location = useLocation();
  const { isSignedIn } = useAuth();
  const [chatOpenTrigger, setChatOpenTrigger] = useState(false);
  const openChat = () => setChatOpenTrigger(true);
  const hasWorkspaceThemeToggle = isSignedIn &&
    (location.pathname === '/ai' ||
      (location.pathname.startsWith('/ai/') && location.pathname !== '/ai/about') ||
      location.pathname.startsWith('/codeflow/') ||
      location.pathname === '/shared-rooms');
  const hasInlineThemeToggle = hasWorkspaceThemeToggle || (isSignedIn && location.pathname === '/');

  useEffect(() => {
    window.scrollTo({ top: 0, left: 0, behavior: 'instant' });
  }, [location.pathname]);

  return (
    <div className="app-frame" data-theme={theme}>
      {!hasInlineThemeToggle && (
        <ThemeToggle className={`theme-toggle-global ${isSignedIn ? 'theme-toggle-above-chat' : ''}`} />
      )}
      <Toaster position="bottom-right" reverseOrder={false} />
      <Routes>
        <Route path='/' element={<Home onOpenChat={openChat} />} />
        <Route path='/codeflow' element={<><Navbar /><CodeFlowMarketing /></>} />
        <Route path='/codeflow/:workflowId' element={<Layout onOpenChat={openChat} />}>
          <Route index element={<Flowchart />} />
        </Route>
        <Route path='/shared-rooms' element={<Layout onOpenChat={openChat} />}>
          <Route index element={<SharedRooms />} />
        </Route>
        <Route path='/sign-up' element={<SignUpPage />} />
        <Route path='/about' element={<About />} />
        <Route path='/ai/about' element={<About />} />
        <Route path='/documentation' element={<Documentation />} />
        <Route path='/status' element={<Status />} />
        
        {/* Layout routes wrapper */}
        <Route path='/ai' element={<Layout onOpenChat={openChat} />}>
          <Route index element={<Dashboard />} /> 
          <Route path='dashboard' element={<Dashboard />} />
          <Route path='plans' element={<Plan />} />
          <Route path='blogs' element={<Blogs />} />
          <Route path='blog/:id' element={<BlogDetailsPage />} />
          <Route path='create-blog/editor' element={<BlogEditor />} />
          <Route path='admin-dashboard' element={<AdminDashboard />} />
          <Route path='write-article' element={<WriteArticle />} />
          <Route path='blog-titles' element={<BlogTitles />} />
          <Route path='generate-images' element={<GenerateImages/>} />
          <Route path='remove-background' element={<RemoveBackground />} />
          <Route path='describe-problem' element={<DescribeProblem />} />
          <Route path='flowchart' element={<Flowchart />} />
          <Route path='flowchart/:workflowId' element={<Flowchart />} />
          <Route path='review-resume' element={<ReviewResume />} />
          <Route path='community' element={<Community />} />
          <Route path='codeflow' element={<CodeFlow />} />
          <Route path='shared-rooms' element={<SharedRooms />} />
        </Route>
      </Routes>
      {isSignedIn && (
        <Chatbot openTrigger={chatOpenTrigger} setOpenTrigger={setChatOpenTrigger} />
      )}
    </div>
  );
};

export default App;
