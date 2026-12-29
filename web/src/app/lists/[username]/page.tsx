'use client';

import { useParams } from 'next/navigation';
import { useAuth } from '@/contexts/AuthContext';
import ListsTab from '@/components/organisms/profile/ListsTab';

export default function UserListsPage() {
  const params = useParams();
  const username = params.username as string;
  const { user } = useAuth();
  const isOwnProfile = user?.username === username;

  return (
    <div className="w-full py-2">
      <ListsTab username={username} isOwnProfile={isOwnProfile} />
    </div>
  );
}
