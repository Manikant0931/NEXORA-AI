import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useUser } from '@clerk/clerk-react';
import { Check, Pencil, X } from 'lucide-react';
import toast from 'react-hot-toast';
import Button from './ui/Button';

const EditProfileModal = ({ isOpen, onClose }) => {
  const { user, isLoaded } = useUser();
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [errorMessage, setErrorMessage] = useState('');
  const [isSaving, setIsSaving] = useState(false);
  const dialogRef = useRef(null);

  useEffect(() => {
    if (!isOpen) return;
    setFirstName(user?.firstName || '');
    setLastName(user?.lastName || '');
    setErrorMessage('');
  }, [isOpen, user]);

  useEffect(() => {
    if (!isOpen) return undefined;
    const closeOnEscape = (event) => {
      if (event.key === 'Escape' && !isSaving) onClose();
    };
    window.addEventListener('keydown', closeOnEscape);
    return () => window.removeEventListener('keydown', closeOnEscape);
  }, [isOpen, isSaving, onClose]);

  if (!isOpen) return null;

  const trimmedFirstName = firstName.trim();
  const trimmedLastName = lastName.trim();
  const previewName = [trimmedFirstName, trimmedLastName].filter(Boolean).join(' ') || 'Your name';

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (!trimmedFirstName) {
      setErrorMessage('First name is required.');
      return;
    }
    if (trimmedFirstName.length > 50 || trimmedLastName.length > 50) {
      setErrorMessage('Names must be 50 characters or fewer.');
      return;
    }
    if (!user) {
      setErrorMessage('Your profile is not available. Please reload and try again.');
      return;
    }

    setIsSaving(true);
    setErrorMessage('');
    try {
      await user.update({ firstName: trimmedFirstName, lastName: trimmedLastName });
      await user.reload();
      toast.success('Profile name updated!');
      onClose();
    } catch (error) {
      setErrorMessage(error?.errors?.[0]?.message || error?.message || 'Unable to update your profile name.');
    } finally {
      setIsSaving(false);
    }
  };

  const handleBackdropClick = (event) => {
    if (event.target === event.currentTarget && !isSaving) onClose();
  };

  const handleDialogKeyDown = (event) => {
    if (event.key !== 'Tab') return;
    const focusableElements = dialogRef.current?.querySelectorAll('button:not(:disabled), input:not(:disabled)');
    if (!focusableElements?.length) return;
    const firstElement = focusableElements[0];
    const lastElement = focusableElements[focusableElements.length - 1];
    if (event.shiftKey && document.activeElement === firstElement) {
      event.preventDefault();
      lastElement.focus();
    } else if (!event.shiftKey && document.activeElement === lastElement) {
      event.preventDefault();
      firstElement.focus();
    }
  };

  return createPortal(
    <div className="profile-modal-backdrop" onMouseDown={handleBackdropClick}>
      <section
        ref={dialogRef}
        aria-labelledby="edit-profile-heading"
        aria-modal="true"
        className="profile-modal"
        onKeyDown={handleDialogKeyDown}
        role="dialog"
      >
        <div className="flex items-start justify-between gap-4">
          <div className="flex items-start gap-3">
            <span className="profile-modal-icon"><Pencil aria-hidden="true" className="h-4 w-4" /></span>
            <div>
              <h2 id="edit-profile-heading" className="text-lg font-semibold text-[var(--foreground)]">Edit profile name</h2>
              <p className="mt-1 text-sm text-[var(--muted)]">Update how your name appears across Nexora AI.</p>
            </div>
          </div>
          <Button type="button" variant="ghost" onClick={onClose} disabled={isSaving} aria-label="Close dialog" className="profile-modal-close">
            <X className="h-4 w-4" />
          </Button>
        </div>

        <form className="mt-6 space-y-4" onSubmit={handleSubmit}>
          <label className="profile-modal-label" htmlFor="profile-first-name">
            <span>First name <span className="profile-required" aria-hidden="true">*</span></span>
            <input
              autoComplete="given-name"
              autoFocus
              id="profile-first-name"
              maxLength={50}
              onChange={(event) => {
                setFirstName(event.target.value);
                if (event.target.value.trim()) setErrorMessage('');
              }}
              placeholder="First name"
              aria-describedby={errorMessage ? 'profile-name-error' : undefined}
              aria-invalid={Boolean(errorMessage && !trimmedFirstName)}
              aria-required="true"
              value={firstName}
            />
          </label>

          <label className="profile-modal-label" htmlFor="profile-last-name">
            <span>Last name <span className="profile-label-optional">(optional)</span></span>
            <input
              autoComplete="family-name"
              id="profile-last-name"
              maxLength={50}
              onChange={(event) => {
                setLastName(event.target.value);
                if (firstName.trim()) setErrorMessage('');
              }}
              placeholder="Last name"
              value={lastName}
            />
          </label>

          <div className="profile-name-preview" aria-live="polite">
            <span className="text-xs font-medium text-[var(--muted)]">Preview</span>
            <p className="mt-1 text-sm font-medium text-[var(--foreground)]">Welcome back, {trimmedFirstName || 'there'}</p>
            <p className="mt-0.5 text-xs text-[var(--muted)]">Profile name: {previewName}</p>
          </div>

          {errorMessage && (
            <div id="profile-name-error" className="profile-modal-error" role="alert">
              <p>{errorMessage}</p>
              <p className="mt-1 text-xs">If this persists, enable First name and Last name under Clerk Dashboard → User &amp; Authentication → Email, Phone, Username.</p>
            </div>
          )}

          <div className="flex flex-col-reverse gap-2 pt-1 sm:flex-row sm:justify-end">
            <Button type="button" variant="secondary" onClick={onClose} disabled={isSaving} className="profile-modal-cancel">
              Cancel
            </Button>
            <Button type="submit" variant="primary" disabled={!isLoaded || isSaving} className="profile-modal-save">
              {isSaving ? <span className="profile-modal-spinner" aria-hidden="true" /> : <Check aria-hidden="true" className="h-4 w-4" />}
              {isSaving ? 'Saving…' : 'Save changes'}
            </Button>
          </div>
        </form>
      </section>
    </div>,
    document.body,
  );
};

export default EditProfileModal;
