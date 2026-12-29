import { useTranslations, useTranslations as useUiTranslations } from 'next-intl';
import React, { useState, useRef, useEffect } from 'react';
import { MoreHorizontal, Edit, Flag, Image as ImageIcon, History, Pencil, Trash2 } from 'lucide-react';
import { useRouter } from 'next/navigation';
import toast from 'react-hot-toast';
import { deleteContent } from '@/services/adminService';
import ReportModal from '../ReportModal';
import ManageImagesModal from './ManageImagesModal';

import { useAuth } from '@/contexts/AuthContext';

interface ContentActionsMenuProps {
  contentId: string;
  contentTitle: string;
  contentType: string;
  onImagesChanged?: () => void;
}

export default function ContentActionsMenu({
  contentId,
  contentTitle,
  contentType,
  onImagesChanged,
}: ContentActionsMenuProps) {
  const translateUi = useUiTranslations('Ui');
  const tAdmin = useTranslations('AdminActions');
  const [isOpen, setIsOpen] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [isReportModalOpen, setIsReportModalOpen] = useState(false);
  const [isManageImagesOpen, setIsManageImagesOpen] = useState(false);

  const menuRef = useRef<HTMLDivElement>(null);
  const { user, isPrivileged } = useAuth();
  const router = useRouter();

  const handleDelete = async () => {
    setIsOpen(false);
    if (!confirm(tAdmin('confirmDelete'))) return;

    setIsDeleting(true);
    try {
      const { error } = await deleteContent(contentId as any);

      if (error) {
        console.error('❌ [ContentActionsMenu] Silme hatası:', error);
        toast.error(tAdmin('deleteError'));
        return;
      }

      toast.success(tAdmin('deleteSuccess'));

      const typeMap: Record<string, string> = {
        movies: 'movie',
        games: 'game',
        tvshows: 'tv',
        books: 'book',
      };
      const routeType = typeMap[contentType] || contentType;
      router.push(`/explore/${routeType}`);
    } catch (error: any) {
      console.error('❌ [ContentActionsMenu] Beklenmeyen hata:', error);
      toast.error(tAdmin('deleteError'));
    } finally {
      setIsDeleting(false);
    }
  };

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  if (!user) return null; // Sadece giriş yapmış kullanıcılar görebilir

  return (
    <div className="relative" ref={menuRef}>
      <button
        onClick={() => setIsOpen(!isOpen)}
        className="p-2 rounded-full bg-white/5 hover:bg-white/10 text-gray-300 hover:text-white transition-colors border border-white/10"
        aria-label={translateUi("icerik_secenekleri_eca43ea")}
      >
        <MoreHorizontal className="w-5 h-5" />
      </button>

      {isOpen && (
        <div className="absolute right-0 mt-2 w-52 bg-gray-900 border border-gray-800 rounded-xl shadow-xl overflow-hidden z-40">
          <button
            onClick={() => {
              setIsOpen(false);
              router.push(`/edit-content/${contentType}/${contentId}`);
            }}
            className="w-full flex items-center gap-3 px-4 py-3 text-sm text-gray-300 hover:bg-white/5 hover:text-white transition-colors text-left"
          >
            <Edit className="w-4 h-4" />
            {translateUi("icerigi_duzenle_4aeca88")}
          </button>

          <button
            onClick={() => {
              setIsOpen(false);
              router.push(`/content/${contentType}/${contentId}/history`);
            }}
            className="w-full flex items-center gap-3 px-4 py-3 text-sm text-gray-300 hover:bg-white/5 hover:text-white transition-colors text-left border-t border-gray-800"
          >
            <History className="w-4 h-4" />
            {translateUi("duzenleme_gecmisi_d391bf4")}
          </button>

          <button
            onClick={() => {
              setIsOpen(false);
              setIsManageImagesOpen(true);
            }}
            className="w-full flex items-center gap-3 px-4 py-3 text-sm text-gray-300 hover:bg-white/5 hover:text-white transition-colors text-left border-t border-gray-800"
          >
            <ImageIcon className="w-4 h-4" />
            {translateUi("resimleri_yonet_e4840c2")}
          </button>

          <button
            onClick={() => {
              setIsOpen(false);
              setIsReportModalOpen(true);
            }}
            className="w-full flex items-center gap-3 px-4 py-3 text-sm text-red-400 hover:bg-red-500/10 hover:text-red-500 transition-colors text-left border-t border-gray-800"
          >
            <Flag className="w-4 h-4" />
            {translateUi("raporla_36d9ae7")}
          </button>

          {isPrivileged && (
            <>
              <div className="px-4 pt-2.5 pb-1 text-[11px] font-semibold uppercase tracking-wider text-gray-500 border-t border-gray-800">
                {tAdmin('title')}
              </div>

              <button
                onClick={() => {
                  setIsOpen(false);
                  router.push(`/add-content?id=${contentId}` as any);
                }}
                className="w-full flex items-center gap-3 px-4 py-2.5 text-sm text-amber-400 hover:bg-amber-500/10 hover:text-amber-300 transition-colors text-left"
              >
                <Pencil className="w-4 h-4" />
                {tAdmin('edit')}
              </button>

              <button
                onClick={handleDelete}
                disabled={isDeleting}
                className="w-full flex items-center gap-3 px-4 py-2.5 text-sm text-red-400 hover:bg-red-500/10 hover:text-red-300 transition-colors text-left disabled:opacity-50"
              >
                <Trash2 className="w-4 h-4" />
                {isDeleting ? tAdmin('deleting') : tAdmin('delete')}
              </button>
            </>
          )}
        </div>
      )}

      <ReportModal
        isOpen={isReportModalOpen}
        onClose={() => setIsReportModalOpen(false)}
        targetId={contentId}
        targetType="CONTENT"
        targetTitle={contentTitle}
      />

      <ManageImagesModal
        isOpen={isManageImagesOpen}
        onClose={() => setIsManageImagesOpen(false)}
        contentId={contentId}
        contentTitle={contentTitle}
        onImagesChanged={onImagesChanged}
      />
    </div>
  );
}
