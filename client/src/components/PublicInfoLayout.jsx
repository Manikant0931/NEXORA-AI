import React from 'react';
import Navbar from './Navbar';
import Footer from './Footer';

const PublicInfoLayout = ({ children }) => (
  <div className="min-h-screen bg-[#141719] text-white">
    <Navbar />
    <main className="pt-[76px]">{children}</main>
    <Footer />
  </div>
);

export default PublicInfoLayout;
