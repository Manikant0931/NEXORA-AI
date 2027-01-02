import React, { useEffect, useRef, useState } from 'react';
import { Protect, useClerk, useUser } from '@clerk/clerk-react';
import { ChevronDown, CreditCard, LogOut, Pencil, Settings } from 'lucide-react';
import toast from 'react-hot-toast';
import EditProfileModal from './EditProfileModal';
import Button from './ui/Button';

const ProfileMenu = ({ showSignOut = true, showPlan = true, showIdentity = true }) => {
  const { user } = useUser();
  const { openUserProfile, signOut } = useClerk();
  const [isOpen, setIsOpen] = useState(false);
  const [isEditOpen, setIsEditOpen] = useState(false);
  const menuRef = useRef(null);
  const email = user?.primaryEmailAddress?.emailAddress || 'No email address';
  const displayName = user?.fullName || user?.firstName || 'Your account';
  const initials = displayName
    .split(/\s+/)
    .map((part) => part[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();

  useEffect(() => {
    if (!isOpen) return undefined;
    const closeOnOutsideClick = (event) => {
      if (!menuRef.current?.contains(event.target)) setIsOpen(false);
    };
    const closeOnEscape = (event) => {
      if (event.key === 'Escape') setIsOpen(false);
    };
    document.addEventListener('pointerdown', closeOnOutsideClick);
    window.addEventListener('keydown', closeOnEscape);
    return () => {
      document.removeEventListener('pointerdown', closeOnOutsideClick);
      window.removeEventListener('keydown', closeOnEscape);
    };
  }, [isOpen]);

  const openEditProfile = () => {
    setIsOpen(false);
    setIsEditOpen(true);
  };

  const manageAccount = () => {
    setIsOpen(false);
    openUserProfile();
  };

  const handleSignOut = async () => {
    setIsOpen(false);
    try {
      await signOut({ redirectUrl: '/' });
    } catch (error) {
      toast.error(error?.message || 'Unable to sign out. Please try again.');
    }
  };

  return (
    <>
      <div className="profile-menu-root" ref={menuRef}>
        <Button
          variant="ghost"
          type="button"
          aria-expanded={isOpen}
          aria-haspopup="menu"
          aria-label="Open profile menu"
          className="profile-menu-trigger site-header-avatar"
          onClick={() => setIsOpen((open) => !open)}
        >
          {user?.imageUrl
            ? <img src={user.imageUrl} alt="" className="h-8 w-8 rounded-full object-cover" />
            : <span className="profile-menu-initials">{initials || 'N'}</span>}
          <ChevronDown aria-hidden="true" className={`hidden h-3.5 w-3.5 text-[var(--muted)] transition-transform sm:block ${isOpen ? 'rotate-180' : ''}`} />
        </Button>

        {isOpen && (
          <div className="profile-menu-popover" role="menu" aria-label="Profile actions">
            {showIdentity && (
              <div className="profile-menu-identity">
                {user?.imageUrl
                  ? <img src={user.imageUrl} alt="" className="h-10 w-10 shrink-0 rounded-full object-cover" />
                  : <span className="profile-menu-initials h-10 w-10 shrink-0">{initials || 'N'}</span>}
                <span className="min-w-0">
                  <span className="block truncate text-sm font-semibold text-[var(--foreground)]">{displayName}</span>
                  <span className="mt-0.5 block truncate text-xs text-[var(--muted)]">{email}</span>
                </span>
              </div>
            )}

            {showPlan && (
              <div className="profile-menu-plan">
                <CreditCard aria-hidden="true" className="h-3.5 w-3.5" />
                <Protect plan="premium" fallback={<span>Free plan</span>}><span>Pro plan</span></Protect>
              </div>
            )}

            {(showIdentity || showPlan) && <div className="profile-menu-divider" />}
            <Button type="button" variant="ghost" className="profile-menu-action" role="menuitem" onClick={openEditProfile}>
              <Pencil aria-hidden="true" className="h-4 w-4" />
              Edit Profile Name
            </Button>
            <Button type="button" variant="ghost" className="profile-menu-action" role="menuitem" onClick={manageAccount}>
              <Settings aria-hidden="true" className="h-4 w-4" />
              Manage Account
            </Button>
            {showSignOut && (
              <Button type="button" variant="ghost" className="profile-menu-action profile-menu-signout" role="menuitem" onClick={handleSignOut}>
                <LogOut aria-hidden="true" className="h-4 w-4" />
                Sign Out
              </Button>
            )}
          </div>
        )}
      </div>
      <EditProfileModal isOpen={isEditOpen} onClose={() => setIsEditOpen(false)} />
    </>
  );
};

export default ProfileMenu;
