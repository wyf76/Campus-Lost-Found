import { useEffect, useRef, useState } from 'react';
import { api } from '../api';

export default function ProfileDialog({ userId, onClose, onSessionExpired }) {
  const dialog = useRef(null);
  const [profile, setProfile] = useState(null);
  const [error, setError] = useState('');
  const [photoFailed, setPhotoFailed] = useState(false);

  useEffect(() => {
    if (!dialog.current.open) dialog.current.showModal();
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    api('/api/users/' + userId + '/', { signal: controller.signal }).then(({ user }) => {
      if (!controller.signal.aborted) setProfile(user);
    }).catch(error => {
      if (controller.signal.aborted) return;
      if (error.status === 401) onSessionExpired();
      else setError(error.message);
    });
    return () => controller.abort();
  }, [userId, onSessionExpired]);

  return (
    <dialog className="panel profile-dialog" ref={dialog} onClose={onClose} aria-labelledby="profile-heading">
      <h2 id="profile-heading">{profile?.full_name || 'Student profile'}</h2>
      {!profile && !error && <p role="status">Loading profile…</p>}
      {error && <p className="error" role="alert">{error}</p>}
      {profile && (
        <>
          {profile.profile_picture && !photoFailed && (
            <img className="profile-picture" src={profile.profile_picture} alt="" onError={() => setPhotoFailed(true)} />
          )}
          <p>{profile.email}</p>
        </>
      )}
      <form method="dialog">
        <button type="submit" className="secondary">Close profile</button>
      </form>
    </dialog>
  );
}
