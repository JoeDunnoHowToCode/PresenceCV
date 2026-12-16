import React, { CSSProperties, useState } from 'react';
import { createPortal } from 'react-dom';
import { useTranslation } from 'react-i18next';
import { useNotice } from '../../contexts/NoticeContext';
import SharedLinksManager from './SharedLinksManager';
import { Droppable, Draggable } from '@hello-pangea/dnd';
import { Link } from 'react-router-dom';
import * as LucideIcons from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';

import { ICONS, AVAILABLE_BLOCK_ICONS, THEME_COLORS, AVAILABLE_ICONS } from '../../constants';
import ProfileSwitcher from './ProfileSwitcher';
import ThemePicker from './ThemePicker';
import LanguageSwitcher from '../LanguageSwitcher';
import PhotoUploadCrop from './PhotoUploadCrop';
import InfoEditor from './InfoEditor';
import ListBlockEditor from './ListBlockEditor';
import TagsBlockEditor from './TagsBlockEditor';
import { EditorLayoutProps } from './EditorLayoutProps';
import { useModalDialog } from '../../hooks/useModalDialog';

export default function MobileEditLayout(props: EditorLayoutProps) {
  const {
    data, appState, user, activeTab, isMobileMenuOpen, setIsMobileMenuOpen,
    isMobile, openIconMenuId, setOpenIconMenuId, isSidebarCollapsed,
    setIsSidebarCollapsed, setProfileToDelete, setBlockToDelete,
    setIsLogoutModalOpen, openShareModal, isSharing, tabsContainerRef,
    handleTabClick, switchProfile, createProfile, renameProfile, deleteProfile,
    updateThemeColor, updateBlockTitle, updateBlockIcon, removeBlock, snapshotUrl,
    setSnapshotUrl, copiedSection, setCopiedSection, isInitializingLive,
    handleCopyLink, ensureLiveLink, revokeLiveLink, handleExportPDF, updateProfile,
    addContactItem, updateContactItem, removeContactItem,
    addListItem, updateListItem, removeListItem, addTagItem, updateTagItem, removeTagItem,
    addBlock, isShareModalOpen, setIsShareModalOpen, blockToDelete, profileToDelete, setIsImportModalOpen, setActiveTab,
    isPro, isAdmin
  } = props;
  const { t } = useTranslation();
  const { notify } = useNotice();
  const [iconMenuRect, setIconMenuRect] = useState<DOMRect | null>(null);

  const closeShareModal = () => { setIsShareModalOpen(false); setSnapshotUrl(null); setCopiedSection(null); };
  const { ref: shareDialogRef, titleId: shareTitleId } = useModalDialog(isShareModalOpen, closeShareModal);
  const { ref: deleteSectionDialogRef, titleId: deleteSectionTitleId } = useModalDialog(!!blockToDelete, () => setBlockToDelete(null));
  const { ref: deleteProfileDialogRef, titleId: deleteProfileTitleId } = useModalDialog(!!profileToDelete, () => setProfileToDelete(null));
  const { ref: iconPickerRef } = useModalDialog(openIconMenuId !== null, () => setOpenIconMenuId(null));

  const activeBlock = data.blocks[activeTab];

  return (
    <>
      <div 
        className="min-h-screen bg-bg relative overflow-x-hidden flex flex-row font-sans"
        style={{ '--theme-accent': data.themeColor } as CSSProperties}
      >
        {/* The Animated Background */}
        <div className={`depth-bg ${data.enableAnimation ? 'animated' : ''} absolute inset-0 z-0 pointer-events-none`} />

        {isShareModalOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/20 backdrop-blur-sm p-4">
            <div ref={shareDialogRef} role="dialog" aria-modal="true" aria-labelledby={shareTitleId} className="bg-white p-8 rounded-2xl max-w-lg w-full flex flex-col items-center text-center border border-[#eceae4] shadow-xl relative">
              <button
                onClick={closeShareModal}
                aria-label={t('common.close')}
                className="absolute top-4 right-4 text-[#5f5f5d] hover:text-[#1c1c1c] transition-colors p-2"
              >
                <LucideIcons.X className="w-5 h-5" />
              </button>

              <LucideIcons.Share2 className="w-10 h-10 text-accent mb-4" />
              <h3 id={shareTitleId} className="text-2xl text-[#1c1c1c] mb-2">{t('common.shareResume')}</h3>
              <p className="text-sm text-[#5f5f5d] mb-8">
                {t('common.shareResumeDesc')}
              </p>

              <div className="flex flex-col gap-5 w-full">
                <div className="flex flex-col gap-2 w-full text-left p-4 rounded-xl border border-[#eceae4] bg-[#f9f8f5]">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2 text-[#1c1c1c] font-medium">
                      <LucideIcons.Camera className="w-4 h-4 text-accent" />
                      {t('common.snapshotLink')}
                    </div>
                  </div>
                  <p className="text-xs text-[#5f5f5d]">
                    {t('common.snapshotLinkDesc')}
                  </p>
                  <div className="flex items-center gap-2 mt-1">
                    {isSharing ? (
                      <div className="flex-1 flex items-center gap-2 text-xs text-[#5f5f5d] bg-white border border-[#eceae4] rounded-lg px-3 py-2">
                        <LucideIcons.Loader2 className="w-3 h-3 animate-spin shrink-0" />
                        {t('common.generating')}
                      </div>
                    ) : snapshotUrl ? (
                      <input
                        readOnly
                        value={snapshotUrl}
                        onClick={e => (e.target as HTMLInputElement).select()}
                        className="flex-1 text-xs bg-white border border-[#eceae4] rounded-lg px-3 py-2 text-[#5f5f5d] outline-none cursor-text select-all"
                      />
                    ) : (
                      <div className="flex-1 text-xs text-red-400 bg-red-50 border border-red-100 rounded-lg px-3 py-2">
                        {t('common.generateFailed')}
                      </div>
                    )}
                    <button
                      onClick={() => snapshotUrl && handleCopyLink(snapshotUrl, 'snapshot')}
                      disabled={!snapshotUrl || isSharing}
                      className="shrink-0 flex items-center gap-1 px-3 py-2 rounded-lg text-xs font-medium bg-[#eceae4] hover:bg-[#dcdbd7] disabled:opacity-40 transition-colors"
                    >
                      {copiedSection === 'snapshot'
                        ? <><LucideIcons.Check className="w-3 h-3 text-green-600" /> {t('common.copied')}</>
                        : <><LucideIcons.Copy className="w-3 h-3" /> {t('common.copy')}</>}
                    </button>
                  </div>
                </div>

                <div className="flex flex-col gap-2 w-full text-left p-4 rounded-xl border border-accent/20 bg-accent/5">
                  <div className="flex items-center gap-2 text-[#1c1c1c] font-medium">
                    <LucideIcons.Radio className="w-4 h-4 text-accent" />
                    {t('common.liveLink')}
                    {data.liveId && (
                      <span className="ml-auto text-[10px] tracking-widest text-green-600 bg-green-50 border border-green-200 px-2 py-0.5 rounded-full">
                        {t('common.active')}
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-[#5f5f5d]">
                    {t('common.liveLinkDesc')}
                  </p>
                  <div className="flex items-center gap-2 mt-1">
                    {isInitializingLive ? (
                      <div className="flex-1 flex items-center gap-2 text-xs text-[#5f5f5d] bg-white border border-[#eceae4] rounded-lg px-3 py-2">
                        <LucideIcons.Loader2 className="w-3 h-3 animate-spin shrink-0" />
                        {t('common.creatingLiveLink')}
                      </div>
                    ) : data.liveId ? (
                      <input
                        readOnly
                        value={`${window.location.origin}/view?live=${data.liveId}`}
                        onClick={e => (e.target as HTMLInputElement).select()}
                        className="flex-1 text-xs bg-white border border-[#eceae4] rounded-lg px-3 py-2 text-[#5f5f5d] outline-none cursor-text select-all"
                      />
                    ) : (
                      <button
                        onClick={ensureLiveLink}
                        className="flex-1 flex items-center justify-center gap-2 text-xs text-accent bg-accent/10 border border-accent/20 rounded-lg px-3 py-2 hover:bg-accent/20 transition-colors"
                      >
                        <LucideIcons.Plus className="w-3 h-3" />
                        {t('common.createLiveLink')}
                      </button>
                    )}
                    {data.liveId && (
                      <button
                        onClick={() => handleCopyLink(`${window.location.origin}/view?live=${data.liveId}`, 'live')}
                        className="shrink-0 flex items-center gap-2 px-3 py-2 rounded-lg text-xs font-medium bg-[#eceae4] text-[#1c1c1c] hover:bg-[#dcdbd7] transition-colors"
                      >
                        {copiedSection === 'live'
                          ? <><LucideIcons.Check className="w-3 h-3 text-green-600" /> {t('common.copied')}</>
                          : <><LucideIcons.Copy className="w-3 h-3" /> {t('common.copy')}</>}
                      </button>
                    )}
                  </div>
                </div>

                <SharedLinksManager uid={user?.uid} hasLiveLink={!!data.liveId} onStopLive={revokeLiveLink} />

                <div className="flex flex-col gap-2 w-full text-left p-4 rounded-xl border border-[#eceae4] bg-[#f9f8f5]">
                  <div className="flex items-center gap-2 text-[#1c1c1c] font-medium">
                    <LucideIcons.Download className="w-4 h-4 text-accent" />
                    {t('common.exportPdf')}
                  </div>
                  <p className="text-xs text-[#5f5f5d]">
                    {t('common.exportPdfDesc')}
                  </p>
                  <div className="flex items-center gap-2 mt-1">
                    <button
                      onClick={handleExportPDF}
                      className="flex-1 flex items-center justify-center gap-2 text-xs text-[#1c1c1c] bg-[#eceae4] border border-[#eceae4] rounded-lg px-3 py-2 hover:bg-[#dcdbd7] transition-colors"
                    >
                      <LucideIcons.Download className="w-3 h-3" />
                      {t('common.generatePdf')}
                    </button>
                  </div>
                </div>

              </div>
            </div>
          </div>
        )}

        {blockToDelete && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/20 backdrop-blur-sm p-4">
            <motion.div 
              ref={deleteSectionDialogRef} role="dialog" aria-modal="true" aria-labelledby={deleteSectionTitleId}
              initial={{ opacity: 0, scale: 0.9 }} animate={{ opacity: 1, scale: 1 }}
              className="bg-white p-8 rounded-2xl max-w-md w-full flex flex-col items-center text-center border border-[#eceae4] shadow-xl"
            >
              <LucideIcons.AlertTriangle className="w-12 h-12 text-red-500 mb-4" />
              <h3 id={deleteSectionTitleId} className="text-xl font-medium text-[#1c1c1c] mb-2">{t('common.deleteSectionTitle')}</h3>
              <p className="text-sm text-[#5f5f5d] mb-8">
                {t('common.deleteSectionDesc', { title: data.blocks[blockToDelete]?.title })}
              </p>
              <div className="flex gap-4 w-full">
                <button
                  onClick={() => setBlockToDelete(null)}
                  className="flex-1 py-3 rounded-xl bg-[#f7f4ed] hover:bg-[#eceae4] transition-colors text-[#1c1c1c] font-medium"
                >
                  {t('common.cancel')}
                </button>
                <button
                  onClick={() => {
                    removeBlock(blockToDelete);
                    if (activeTab === blockToDelete) setActiveTab('info');
                    setBlockToDelete(null);
                  }}
                  className="flex-1 py-3 rounded-xl bg-red-500 hover:bg-red-600 transition-colors text-white font-medium"
                >
                  {t('common.confirm')}
                </button>
              </div>
            </motion.div>
          </div>
        )}

        {profileToDelete && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/20 backdrop-blur-sm p-4">
            <motion.div 
              ref={deleteProfileDialogRef} role="dialog" aria-modal="true" aria-labelledby={deleteProfileTitleId}
              initial={{ opacity: 0, scale: 0.9, y: 20 }} 
              animate={{ opacity: 1, scale: 1, y: 0 }}
              className="bg-white p-8 rounded-2xl max-w-md w-full flex flex-col items-center text-center border border-[#eceae4] shadow-xl"
            >
              <LucideIcons.FileWarning className="w-12 h-12 text-red-500 mb-4" />
              {Object.keys(appState.profiles).length <= 1 ? (
                <>
                  <h3 id={deleteProfileTitleId} className="text-xl font-medium text-[#1c1c1c] mb-2">{t('common.unableToDeleteProfileTitle')}</h3>
                  <p className="text-sm text-[#5f5f5d] mb-8">
                    {t('common.unableToDeleteProfileDesc')}
                  </p>
                  <div className="flex gap-4 w-full">
                    <button
                      onClick={() => setProfileToDelete(null)}
                      className="flex-1 py-3 rounded-xl bg-[#f7f4ed] hover:bg-[#eceae4] transition-colors text-[#1c1c1c] font-medium"
                    >
                      {t('common.okay')}
                    </button>
                  </div>
                </>
              ) : (
                <>
                  <h3 id={deleteProfileTitleId} className="text-xl font-medium text-[#1c1c1c] mb-2">{t('common.deleteResumeTitle')}</h3>
                  <p className="text-sm text-[#5f5f5d] mb-8">
                    {t('common.deleteResumeDesc', { name: appState.profiles[profileToDelete]?.name })}
                  </p>
                  <div className="flex gap-4 w-full">
                    <button
                      onClick={() => setProfileToDelete(null)}
                      className="flex-1 py-3 rounded-xl bg-[#f7f4ed] hover:bg-[#eceae4] transition-colors text-[#1c1c1c] font-medium"
                    >
                      {t('common.cancel')}
                    </button>
                    <button
                      onClick={() => {
                        deleteProfile(profileToDelete);
                        setProfileToDelete(null);
                      }}
                      className="flex-1 py-3 rounded-xl bg-red-500 hover:bg-red-600 transition-colors text-white font-medium"
                    >
                      {t('common.confirm')}
                    </button>
                  </div>
                </>
              )}
            </motion.div>
          </div>
        )}

        {/* --- Responsive Left Sidebar (Visible on md+ screens) --- */}
        <div className={`hidden md:flex flex-col gap-4 py-6 px-3 lg:p-6 shrink-0 z-[60] sticky top-0 h-screen border-r border-[#eceae4] bg-white/60 backdrop-blur-md overflow-visible transition-all duration-300 relative ${isSidebarCollapsed ? 'w-20 md:w-24 lg:p-4' : 'w-20 md:w-24 lg:w-72'}`}>
          
          {/* Collapse Toggle Button */}
          <button
            onClick={() => setIsSidebarCollapsed(!isSidebarCollapsed)}
            className="hidden lg:flex absolute -right-3 top-1/2 -translate-y-1/2 p-1.5 rounded-full bg-white border border-[#eceae4] text-[#5f5f5d] hover:text-[#1c1c1c] hover:bg-[#f7f4ed] shadow-sm z-50 transition-colors"
            title={isSidebarCollapsed ? "Expand Sidebar" : "Collapse Sidebar"}
          >
            <LucideIcons.ChevronLeft className={`w-4 h-4 transition-transform duration-300 ${isSidebarCollapsed ? 'rotate-180' : ''}`} />
          </button>
          
          {/* Row 1: Logo & Brand */}
          <Link 
            to="/"
            className={`flex items-center gap-3 p-2 group overflow-visible shrink-0 relative lg:ml-2 ${isSidebarCollapsed ? 'justify-center lg:ml-0 lg:p-3' : ''}`}
          >
            <img 
              src="/favicon.png" 
              alt="PresenceCV Logo" 
              className="w-8 h-8 lg:w-9 lg:h-9 rounded-full shrink-0 shadow-sm group-hover:scale-105 transition-transform duration-300 min-w-[32px] lg:min-w-[36px]" 
              style={{ mixBlendMode: 'multiply' }}
            />
            <span className={`text-[#1c1c1c] font-semibold tracking-widest text-lg lg:text-xl transition-all whitespace-nowrap lg:relative z-50 lg:pointer-events-auto ${isSidebarCollapsed ? 'hidden' : 'hidden lg:inline-block'}`}>
              PresenceCV
            </span>
          </Link>

          <div className="w-full h-px bg-[#eceae4] my-2 shrink-0" />

          {/* Row 2: User Avatar & Logout */}
          <div className={`flex items-center gap-3 lg:px-5 lg:py-3 p-2 rounded-2xl border border-[#eceae4] bg-white/50 shadow-sm justify-center shrink-0 relative z-40 ${isSidebarCollapsed ? 'flex-col lg:p-3 lg:rounded-2xl' : 'flex-col lg:flex-row lg:justify-start lg:rounded-full'}`}>
             {user?.photoURL ? (
               <img src={user.photoURL} alt="User avatar" className="w-8 h-8 lg:w-7 lg:h-7 rounded-full border border-[#eceae4] shrink-0 object-cover min-w-[32px] lg:min-w-[28px]" />
             ) : (
               <div className="w-8 h-8 lg:w-7 lg:h-7 rounded-full bg-[#1c1c1c]/5 flex items-center justify-center shrink-0 min-w-[32px] lg:min-w-[28px]">
                 <LucideIcons.User className="w-4 h-4 text-[#1c1c1c]" />
               </div>
             )}
             <div className={`flex-1 min-w-0 ${isSidebarCollapsed ? 'hidden' : 'hidden lg:block'}`}>
               <div className="text-xs text-[#5f5f5d] font-medium truncate">{user?.email || t('common.user')}</div>
             </div>
             
             {/* Log Out Buttons */}
             <button 
               onClick={() => setIsLogoutModalOpen(true)}
               className={`text-[#5f5f5d] hover:text-[#1c1c1c] transition-colors p-2 rounded-full hover:bg-black/5 shrink-0 ${isSidebarCollapsed ? 'hidden' : 'hidden lg:block'}`}
               title="Log Out"
             >
               <LucideIcons.LogOut className="w-4 h-4" />
             </button>
             <button 
               onClick={() => setIsLogoutModalOpen(true)}
               className={`flex items-center justify-center p-2 rounded-full text-[#5f5f5d] hover:text-[#1c1c1c] transition-all hover:bg-black/5 shrink-0 mt-2 border border-[#eceae4] bg-white/50 shadow-sm ${isSidebarCollapsed ? 'lg:flex lg:mt-0 lg:border-none lg:bg-transparent lg:shadow-none' : 'lg:hidden'}`}
               title="Log Out"
             >
               <LucideIcons.LogOut className="w-4 h-4" />
             </button>
          </div>

          <div className="mt-2 w-full">
            <LanguageSwitcher isCollapsed={isSidebarCollapsed} />
          </div>

          <div className="w-full h-px bg-[#eceae4] my-2 shrink-0 hidden lg:block" />

          {/* Row 3: Profile Switcher Dropdown */}
          <ProfileSwitcher 
            profiles={appState.profiles}
            profileOrder={appState.profileOrder}
            activeProfileId={appState.activeProfileId}
            switchProfile={switchProfile}
            createProfile={createProfile}
            renameProfile={renameProfile}
            setProfileToDelete={setProfileToDelete}
            reorderProfiles={props.reorderProfiles}
            isPro={isPro}
            isAdmin={isAdmin}
            isCollapsed={isSidebarCollapsed}
          />

          {/* Row 3: Theme Picker Dropdown */}
          <ThemePicker 
            themeColor={data.themeColor}
            updateThemeColor={updateThemeColor}
            THEME_COLORS={THEME_COLORS}
            isCollapsed={isSidebarCollapsed}
          />

          {/* Row 5: Share Button */}
          <button
            onClick={openShareModal}
            disabled={isSharing}
            className={`p-3 lg:px-5 lg:py-3 rounded-full flex items-center justify-center lg:justify-between gap-4 w-full bg-white/50 text-[#1c1c1c] hover:bg-white transition-colors disabled:opacity-50 border border-[#eceae4] shadow-sm group shrink-0 ${isSidebarCollapsed ? 'lg:p-3 lg:justify-center lg:rounded-2xl' : ''}`}
          >
            <div className="flex items-center gap-3">
              <LucideIcons.Share2 className="w-4 h-4 text-accent shrink-0 lg:w-4 lg:h-4" />
              <span className={`text-sm tracking-widest font-medium ${isSidebarCollapsed ? 'hidden' : 'hidden lg:block'}`}>{t('editor.sidebar.share')}</span>
            </div>
          </button>
        </div>

        {/* --- Main Content Area --- */}
        <div className="flex-1 flex flex-col relative z-10 h-screen overflow-y-auto min-w-0">
          {/* Mobile Top Header (Visible only on mobile < md) */}
          <div className="md:hidden sticky top-0 z-40 bg-white/80 backdrop-blur-md border-b border-[#eceae4] px-4 py-3 flex items-center justify-between gap-2 shadow-sm shrink-0">
            <div className="flex items-center gap-2 min-w-0 flex-1">
              <Link to="/" className="flex items-center gap-2 shrink-0">
                <img src="/favicon.png" alt="PresenceCV" className="w-7 h-7 rounded-full shrink-0" style={{ mixBlendMode: 'multiply' }} />
              </Link>
              <div className="flex-1 min-w-0 max-w-[200px]">
                <ProfileSwitcher 
                  profiles={appState.profiles}
                  activeProfileId={appState.activeProfileId}
                  switchProfile={switchProfile}
                  createProfile={createProfile}
                  renameProfile={renameProfile}
                  setProfileToDelete={setProfileToDelete}
                  isPro={isPro}
                  isAdmin={isAdmin}
                  isCollapsed={false}
                />
              </div>
            </div>
            <div className="flex items-center gap-1.5 shrink-0">
              <ThemePicker 
                themeColor={data.themeColor}
                updateThemeColor={updateThemeColor}
                THEME_COLORS={THEME_COLORS}
                isCollapsed={false}
              />
              <button
                onClick={openShareModal}
                disabled={isSharing}
                className="p-2 rounded-xl bg-white/50 border border-[#eceae4] text-[#1c1c1c] hover:bg-white shadow-sm shrink-0"
                title="Share Resume"
              >
                <LucideIcons.Share2 className="w-4 h-4 text-accent" />
              </button>
              <button
                onClick={() => setIsLogoutModalOpen(true)}
                className="p-2 rounded-xl bg-white/50 border border-[#eceae4] text-[#5f5f5d] hover:text-[#1c1c1c] hover:bg-white shadow-sm shrink-0"
                title="Log Out"
              >
                <LucideIcons.LogOut className="w-4 h-4" />
              </button>
            </div>
          </div>

          <div className="max-w-5xl mx-auto w-full flex flex-col gap-6 lg:gap-8 mb-16 p-4 lg:p-6 pt-6 lg:pt-10 shrink-0">
          
          {/* Row 1: Main Tabs & Add Block */}
          <div className="relative w-full z-[35]">
            <div className="absolute inset-0 bg-white/60 rounded-3xl backdrop-blur-md border border-[#eceae4] shadow-sm pointer-events-none" />
            <div className="flex items-center justify-between gap-2 p-2 w-full relative">
            {isMobile ? (
              <div className="relative flex-1 min-w-0">
                 <div 
                   className="flex items-center justify-between w-full px-4 py-2.5 rounded-full whitespace-nowrap bg-[#1c1c1c] text-white font-medium cursor-pointer"
                   onClick={() => setIsMobileMenuOpen(!isMobileMenuOpen)}
                 >
                   <div className="flex items-center gap-2 flex-1 min-w-0">
                     {activeTab === 'info' ? <LucideIcons.User className="w-4 h-4 shrink-0" /> : (() => {
                       const block = data.blocks[activeTab];
                       const FinalIcon = !block?.icon ? null : (block?.icon ? (LucideIcons as any)[block.icon] || LucideIcons.Briefcase : ICONS[activeTab] || LucideIcons.Briefcase);
                       return (
                          <div className="relative shrink-0 flex items-center justify-center">
                            <button
                              type="button"
                              aria-label={t('editor.a11y.chooseSectionIcon', { title: block?.title })}
                              aria-haspopup="dialog"
                              aria-expanded={openIconMenuId === activeTab}
                              onClick={(e) => { e.stopPropagation(); setOpenIconMenuId(openIconMenuId === activeTab ? null : activeTab); setIconMenuRect(e.currentTarget.getBoundingClientRect()); }}
                              className="flex items-center justify-center"
                            >
                              {FinalIcon ? (
                                <FinalIcon className="w-4 h-4 text-white/70 hover:text-white transition-colors cursor-pointer" />
                              ) : (
                                <span className="block w-4 h-4 rounded-full border border-dashed border-white/30 hover:border-white transition-colors cursor-pointer" />
                              )}
                            </button>
                           {openIconMenuId === activeTab && typeof document !== 'undefined' && createPortal(
                             <div style={{ position: 'absolute', top: 0, left: 0, width: '100%', zIndex: 99999 }}>
                               <div className="fixed inset-0 z-[99998]" onClick={(e) => { e.stopPropagation(); setOpenIconMenuId(null); }} />
                               <div 
                                 ref={iconPickerRef}
                                 role="dialog"
                                 aria-modal="true"
                                 aria-label={t('editor.a11y.chooseSectionIcon', { title: block?.title })}
                                 className="fixed bg-white border border-[#eceae4] shadow-lg rounded-xl p-3 grid grid-cols-5 gap-3 z-[99999] w-max" 
                                 style={{ 
                                   top: iconMenuRect ? iconMenuRect.bottom + 8 : '50%', 
                                   left: iconMenuRect ? iconMenuRect.left : '50%',
                                   transform: iconMenuRect ? 'none' : 'translate(-50%, -50%)'
                                 }}
                                 onClick={e => e.stopPropagation()}
                               >
                                 <button
                                   type="button"
                                   className="w-4 h-4 cursor-pointer flex items-center justify-center hover:text-accent transition-colors text-base"
                                   onClick={() => { updateBlockIcon(activeTab, ''); setOpenIconMenuId(null); }}
                                   aria-label={t('editor.a11y.noIcon')}
                                   title={t('editor.a11y.noIcon')}
                                 >
                                   🚫
                                 </button>
                                 {AVAILABLE_BLOCK_ICONS.map((iconName: string) => {
                                   const OptionIcon = (LucideIcons as any)[iconName];
                                   return OptionIcon ? (
                                     <button
                                       type="button"
                                       key={iconName}
                                       aria-label={t(`editor.icons.${iconName}`)}
                                       className="w-4 h-4 cursor-pointer text-[#5f5f5d] hover:text-accent transition-colors"
                                       onClick={() => { updateBlockIcon(activeTab, iconName); setOpenIconMenuId(null); }}
                                     >
                                       <OptionIcon className="w-4 h-4" />
                                     </button>
                                   ) : null;
                                 })}
                               </div>
                             </div>,
                             document.body
                           )}
                         </div>
                       );
                     })()}
                     {activeTab === 'info' ? (
                       <span className="text-sm tracking-widest truncate flex-1 text-left">{t('editor.tabs.info')}</span>
                     ) : (
                       <input 
                         value={data.blocks[activeTab]?.title || ''}
                         onClick={e => e.stopPropagation()}
                         onChange={e => updateBlockTitle(activeTab, e.target.value)}
                         className="text-sm tracking-widest truncate bg-transparent outline-none border-b border-white/20 focus:border-white w-full text-white font-medium pb-0.5 min-w-0"
                         placeholder="Section Name"
                       />
                     )}
                   </div>
                   
                   {/* A real button for keyboard users; its click bubbles to the toggle handler above. */}
                   <button
                     type="button"
                     aria-expanded={isMobileMenuOpen}
                     aria-label={t('editor.layout.chooseSection')}
                     className="flex items-center gap-2 pl-2 shrink-0"
                   >
                     <LucideIcons.ChevronDown aria-hidden="true" className={`w-4 h-4 transition-transform ${isMobileMenuOpen ? 'rotate-180' : ''}`} />
                   </button>
                 </div>
                 <AnimatePresence>
                   {isMobileMenuOpen && (
                     <motion.div 
                       initial={{ opacity: 0, y: -10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, scale: 0.95 }}
                       className="absolute top-14 left-0 right-0 bg-white rounded-3xl flex flex-col p-2 gap-1 z-50 border border-[#eceae4] shadow-xl min-w-[200px]"
                     >
                       <button
                         onClick={() => { handleTabClick('info'); setIsMobileMenuOpen(false); }}
                         className={`flex items-center gap-3 px-4 py-3 rounded-2xl transition-all ${activeTab === 'info' ? 'bg-[#f7f4ed] text-[#1c1c1c]' : 'text-[#5f5f5d] hover:bg-black/5 hover:text-[#1c1c1c]'}`}
                       >
                         <LucideIcons.User className="w-4 h-4 text-accent" />
                         <span className="text-sm tracking-widest font-medium">{t('editor.tabs.info')}</span>
                       </button>
                       {data.blockOrder.map((blockId, index) => {
                         const block = data.blocks[blockId];
                         if (!block) return null;
                         const BlockIcon = !block.icon ? (block.type === 'list' ? LucideIcons.List : LucideIcons.Tags) : ((LucideIcons as any)[block.icon] || (block.type === 'list' ? LucideIcons.List : LucideIcons.Tags));
                         return (
                           <div key={blockId} className="group flex items-center gap-2 px-4 py-3 rounded-2xl transition-all cursor-pointer hover:bg-black/5 text-[#5f5f5d] hover:text-[#1c1c1c]" onClick={() => { handleTabClick(blockId); setIsMobileMenuOpen(false); }}>
                             <div className="flex-1 flex items-center gap-3 min-w-0">
                               <BlockIcon className="w-4 h-4 shrink-0 text-accent" />
                               {/* A real button for keyboard users; its click bubbles to the row handler above. */}
                              <button type="button" className="text-sm tracking-widest font-medium truncate text-left">{block.title}</button>
                             </div>
                             <div className="flex items-center gap-1 shrink-0">
                               <button
                                 type="button"
                                 disabled={index === 0}
                                 onClick={(e) => {
                                   e.stopPropagation();
                                   props.reorderBlocks(index, index - 1);
                                 }}
                                 className="p-1 text-[#5f5f5d] disabled:opacity-20 hover:text-accent transition-colors"
                                 title="Move Up"
                               >
                                 <LucideIcons.ChevronUp className="w-4 h-4" />
                               </button>
                               <button
                                 type="button"
                                 disabled={index === data.blockOrder.length - 1}
                                 onClick={(e) => {
                                   e.stopPropagation();
                                   props.reorderBlocks(index, index + 1);
                                 }}
                                 className="p-1 text-[#5f5f5d] disabled:opacity-20 hover:text-accent transition-colors"
                                 title="Move Down"
                               >
                                 <LucideIcons.ChevronDown className="w-4 h-4" />
                               </button>
                               <button
                                 onClick={(e) => {
                                   e.stopPropagation();
                                   setBlockToDelete(blockId);
                                 }}
                                 className="p-1 rounded-full text-red-500 opacity-100 lg:opacity-0 lg:group-hover:opacity-100 transition-opacity hover:bg-red-50"
                                 title="Delete Section"
                               >
                                 <LucideIcons.X className="w-3.5 h-3.5" />
                               </button>
                             </div>
                           </div>
                         )
                       })}

                        {/* Add Section Actions inside Dropdown */}
                        <div className="pt-2 border-t border-[#eceae4] flex flex-col gap-2 pb-1 mt-1">
                          <button
                            onClick={() => {
                              const newId = addBlock('list');
                              handleTabClick(newId);
                              setIsMobileMenuOpen(false);
                            }}
                            className="flex items-center justify-center gap-2 px-4 py-2.5 rounded-2xl text-xs tracking-widest text-[#5f5f5d] hover:text-accent hover:bg-black/5 transition-colors bg-[#f7f4ed] border border-[#eceae4]"
                          >
                            <LucideIcons.Plus className="w-3.5 h-3.5 text-accent" /> {t("editor.layout.addListView")}
                          </button>
                          <button
                            onClick={() => {
                              const newId = addBlock('tags');
                              handleTabClick(newId);
                              setIsMobileMenuOpen(false);
                            }}
                            className="flex items-center justify-center gap-2 px-4 py-2.5 rounded-2xl text-xs tracking-widest text-[#5f5f5d] hover:text-accent hover:bg-black/5 transition-colors bg-[#f7f4ed] border border-[#eceae4]"
                          >
                            <LucideIcons.Plus className="w-3.5 h-3.5 text-accent" /> {t("editor.layout.addTagView")}
                          </button>
                        </div>
                     </motion.div>
                   )}
                 </AnimatePresence>
              </div>
            ) : (
              <>
                <button
                  onClick={() => handleTabClick('info')}
                  data-active={activeTab === 'info'}
                  className={`mr-2 flex items-center gap-2 px-6 py-2.5 rounded-full transition-all whitespace-nowrap  shrink-0 ${
                    activeTab === 'info' 
                      ? 'bg-[#1c1c1c] text-white font-medium ' 
                      : 'text-text-secondary hover:text-accent hover:bg-white/5'
                  }`}
                >
                  <LucideIcons.User className="w-4 h-4" />
                  <span className="text-sm tracking-widest">{t('editor.tabs.info')}</span>
                </button>

                <Droppable droppableId="tabs" direction="horizontal" type="tabs">
                  {(provided) => (
                    <div 
                      {...provided.droppableProps} 
                      ref={(el) => {
                        provided.innerRef(el);
                        tabsContainerRef.current = el;
                      }}
                      className="flex items-center gap-2 overflow-x-auto glass-scrollbar flex-1 px-2 overscroll-x-contain"
                    >
                      {data.blockOrder.map((blockId, index) => {
                        const block = data.blocks[blockId];
                        if (!block) return null;
                        
                        const FinalIcon = !block.icon ? null : (block.icon ? (LucideIcons as any)[block.icon] || LucideIcons.Briefcase : ICONS[blockId] || LucideIcons.Briefcase);
                        const isActive = activeTab === blockId;

                        return (
                          // @ts-expect-error react-beautiful-dnd types missing key
                          <Draggable key={block.id} draggableId={block.id} index={index}>
                            {(provided, snapshot) => (
                              <div
                                ref={provided.innerRef}
                                {...provided.draggableProps}
                                data-active={isActive}
                                className={`relative flex items-center gap-2 px-6 py-2.5 rounded-full transition-all whitespace-nowrap  shrink-0 group ${snapshot.isDragging ? 'z-50 shadow-2xl' : ''} ${
                                  isActive 
                                    ? 'bg-[#1c1c1c] text-white font-medium ' 
                                    : 'text-text-secondary hover:text-accent hover:bg-white/5'
                                }`}
                              >
                                <div 
                                  {...provided.dragHandleProps}
                                  className="cursor-grab active:cursor-grabbing opacity-50 hover:opacity-100"
                                >
                                  <LucideIcons.GripVertical className="w-4 h-4" />
                                </div>
                                <div onClick={() => handleTabClick(blockId)} className="flex items-center gap-2 px-2 cursor-pointer">
                                  {isActive ? (
                                    <div className="relative flex items-center gap-2" onClick={e => e.stopPropagation()}>
                                      <div className="relative shrink-0 flex items-center justify-center">
                                        {FinalIcon ? (
                                          <FinalIcon 
                                            onClick={(e: any) => { e.stopPropagation(); setOpenIconMenuId(blockId); setIconMenuRect(e.currentTarget.getBoundingClientRect()); }}
                                            className="w-4 h-4 text-white/70 hover:text-white transition-colors cursor-pointer" 
                                          />
                                        ) : (
                                          <div 
                                            onClick={(e: any) => { e.stopPropagation(); setOpenIconMenuId(blockId); setIconMenuRect(e.currentTarget.getBoundingClientRect()); }}
                                            className="w-4 h-4 rounded-full border border-dashed border-white/30 hover:border-white transition-colors cursor-pointer"
                                          />
                                        )}
                                        {openIconMenuId === blockId && typeof document !== 'undefined' && createPortal(
                                          <div style={{ position: 'absolute', top: 0, left: 0, width: '100%', zIndex: 99999 }}>
                                            <div className="fixed inset-0 z-[99998]" onClick={(e) => { e.stopPropagation(); setOpenIconMenuId(null); }} />
                                            <div 
                                              className="fixed bg-white border border-[#eceae4] shadow-lg rounded-xl p-3 grid grid-cols-5 gap-3 z-[99999] w-max" 
                                              style={{ 
                                                top: iconMenuRect ? iconMenuRect.bottom + 8 : '50%', 
                                                left: iconMenuRect ? iconMenuRect.left : '50%',
                                                transform: iconMenuRect ? 'none' : 'translate(-50%, -50%)'
                                              }}
                                              onClick={e => e.stopPropagation()}
                                            >
                                              <div 
                                                className="w-4 h-4 cursor-pointer flex items-center justify-center hover:text-accent transition-colors text-base"
                                                onClick={() => { updateBlockIcon(blockId, ''); setOpenIconMenuId(null); }}
                                                title="No Icon"
                                              >
                                                🚫
                                              </div>
                                              {AVAILABLE_BLOCK_ICONS.map((iconName: string) => {
                                                const OptionIcon = (LucideIcons as any)[iconName];
                                                return OptionIcon ? (
                                                  <OptionIcon 
                                                    key={iconName} 
                                                    className="w-4 h-4 cursor-pointer text-[#5f5f5d] hover:text-accent transition-colors" 
                                                    onClick={() => { updateBlockIcon(blockId, iconName); setOpenIconMenuId(null); }}
                                                  />
                                                ) : null;
                                              })}
                                            </div>
                                          </div>,
                                          document.body
                                        )}
                                      </div>
                                      <input 
                                        value={block.title}
                                        onChange={e => updateBlockTitle(blockId, e.target.value)}
                                        className="text-sm tracking-widest bg-transparent outline-none border-b border-white/20 focus:border-white w-24 sm:w-32 text-center pb-0.5 text-white font-medium"
                                        placeholder="Name"
                                      />
                                    </div>
                                  ) : (
                                    <>
                                      {FinalIcon && <FinalIcon className="w-4 h-4" />}
                                      <span className="text-sm tracking-widest">{block.title}</span>
                                    </>
                                  )}
                                </div>
                                <button
                                  onClick={(e) => { e.stopPropagation(); setBlockToDelete(blockId); }}
                                  className="w-6 h-6 rounded-full flex items-center justify-center transition-all opacity-0 group-hover:opacity-100 bg-white/10 hover:bg-white/20 text-white"
                                  title="Delete Section"
                                >
                                  <LucideIcons.X className="w-3 h-3" />
                                </button>
                              </div>
                            )}
                          </Draggable>
                        );
                      })}
                      {provided.placeholder}
                    </div>
                  )}
                </Droppable>
              </>
            )}
            {!isMobile && (
              <div className="flex items-center gap-1 pl-2 border-l border-white/10 shrink-0">
                <button
                  onClick={() => {
                    const newId = addBlock('list');
                    handleTabClick(newId);
                  }}
                  className="flex items-center justify-center gap-2 px-4 py-2.5 rounded-full text-[10px] sm:text-xs tracking-widest text-text-secondary hover:text-accent hover:bg-white/5 transition-colors whitespace-nowrap"
                >
                  <LucideIcons.Plus className="w-3 h-3" /> {t("editor.layout.listView")}
                </button>
                <button
                  onClick={() => {
                    const newId = addBlock('tags');
                    handleTabClick(newId);
                  }}
                  className="flex items-center justify-center gap-2 px-4 py-2.5 rounded-full text-[10px] sm:text-xs tracking-widest text-text-secondary hover:text-accent hover:bg-white/5 transition-colors whitespace-nowrap"
                >
                  <LucideIcons.Plus className="w-3 h-3" /> {t("editor.layout.tagView")}
                </button>
              </div>
            )}
          </div>
          </div>

          {/* Row 2: Actions */}
          <div 
            className="flex flex-wrap justify-center gap-4"
          >
            <button
              onClick={() => {
                if (!isPro && !isAdmin && Object.keys(appState.profiles).length >= 3) {
                  notify(t('editor.alerts.limitReached'));
                } else {
                  setIsImportModalOpen(true);
                }
              }}
              className="bg-white px-6 py-3 rounded-full flex items-center justify-center gap-2 text-xs md:text-sm tracking-widest hover:bg-[#eceae4] transition-colors text-[#1c1c1c] border border-[#eceae4] shadow-sm whitespace-nowrap"
            >
              <LucideIcons.Upload className="w-4 h-4 text-accent" /> {t("editor.layout.uploadResume")}
            </button>
            <Link
              to="/view"
              className="bg-white px-6 py-3 rounded-full flex items-center justify-center gap-2 text-xs md:text-sm tracking-widest hover:bg-[#eceae4] transition-colors text-[#1c1c1c] border border-[#eceae4] shadow-sm whitespace-nowrap"
            >
              <LucideIcons.Eye className="w-4 h-4 text-accent" /> {t("editor.layout.profilePreview")}
            </Link>
          </div>
        </div>

        <main className="max-w-4xl mx-auto w-full flex-1 relative px-4 lg:px-6 pb-24 shrink-0 min-w-0">
            {activeTab === 'info' ? (
              <div 
                key="info"
                className="flex flex-col items-center text-center space-y-12 py-12"
              >
                <PhotoUploadCrop 
                  photo={data.profile.photo} 
                  photoPosition={data.profile.photoPosition} 
                  updateProfile={updateProfile} 
                />
                
                <InfoEditor 
                  key={appState.activeProfileId}
                  data={data}
                  updateProfile={updateProfile}
                  updateContactItem={updateContactItem}
                  removeContactItem={removeContactItem}
                  addContactItem={addContactItem}
                  AVAILABLE_ICONS={AVAILABLE_ICONS}
                />
              </div>
            ) : activeBlock ? (
              <div key={activeBlock.id}>
                {activeBlock.type === 'list' && (
                  <ListBlockEditor 
                    block={activeBlock}
                    updateBlockTitle={updateBlockTitle}
                    updateListItem={updateListItem}
                    removeListItem={removeListItem}
                    addListItem={addListItem}
                    reorderListItems={props.reorderListItems}
                    isMobile={true}
                  />
                )}

                {activeBlock.type === 'tags' && (
                  <TagsBlockEditor 
                    block={activeBlock}
                    updateBlockTitle={updateBlockTitle}
                    updateTagItem={updateTagItem}
                    removeTagItem={removeTagItem}
                    addTagItem={addTagItem}
                    reorderTagItems={props.reorderTagItems}
                    isMobile={true}
                  />
                )}
              </div>
            ) : null}
        </main>
      </div>
    </div>

    </>
  );
}
