import { useRef, ReactNode } from 'react';
import {
  Activity,
  Banknote,
  Cloud,
  FileCode2,
  Folder,
  Globe,
  Mail,
  Maximize2,
  MessageSquare,
  Minimize2,
  Minus,
  Network,
  Shield,
  ShoppingBag,
  Users,
  X,
} from 'lucide-react';
import { AppId } from '../engine/types';
import { WORLDS } from '../engine/worlds';
import { useObsidianStore } from '../store/useObsidianStore';
import { MailApp } from './apps/MailApp';
import { BrowserApp } from './apps/BrowserApp';
import { ChatApp } from './apps/ChatApp';
import { BankApp } from './apps/BankApp';
import { SocialApp } from './apps/SocialApp';
import { FilesApp } from './apps/FilesApp';
import { SecurityApp } from './apps/SecurityApp';
import { NetworkApp } from './apps/NetworkApp';
import { OpsConsoleApp } from './apps/OpsConsoleApp';
import { LogsMiniApp } from './apps/LogsMiniApp';

const APP_ICONS: Record<AppId, typeof Mail> = {
  mail: Mail,
  browser: Globe,
  chat: MessageSquare,
  bank: Banknote,
  social: Users,
  files: Folder,
  security: Shield,
  network: Network,
  shop: ShoppingBag,
  cloud: Cloud,
  ops: Activity,
  logs: FileCode2,
};

function renderAppContent(id: AppId): ReactNode {
  switch (id) {
    case 'mail':
      return <MailApp />;
    case 'browser':
    case 'shop':
      return <BrowserApp />;
    case 'chat':
      return <ChatApp />;
    case 'bank':
      return <BankApp />;
    case 'social':
      return <SocialApp />;
    case 'files':
      return <FilesApp />;
    case 'cloud':
      return <FilesApp initialLocation="cloud" />;
    case 'security':
      return <SecurityApp />;
    case 'network':
      return <NetworkApp />;
    case 'ops':
      return <OpsConsoleApp />;
    case 'logs':
      return <LogsMiniApp />;
    default:
      return null;
  }
}

export function VirtualDesktop({ heightClass = 'h-[calc(100vh-132px)] min-h-[580px]' }: { heightClass?: string }) {
  const world = useObsidianStore((s) => s.activeWorld);
  const windows = useObsidianStore((s) => s.windows);
  const openWindow = useObsidianStore((s) => s.openWindow);
  const closeWindow = useObsidianStore((s) => s.closeWindow);
  const minimizeWindow = useObsidianStore((s) => s.minimizeWindow);
  const toggleMaximizeWindow = useObsidianStore((s) => s.toggleMaximizeWindow);
  const focusWindow = useObsidianStore((s) => s.focusWindow);
  const moveWindow = useObsidianStore((s) => s.moveWindow);
  const resizeWindow = useObsidianStore((s) => s.resizeWindow);

  const dragRef = useRef<{ id: AppId; startX: number; startY: number; origX: number; origY: number } | null>(null);
  const resizeRef = useRef<{ id: AppId; startX: number; startY: number; origW: number; origH: number } | null>(null);

  if (!world) return null;

  const worldMeta = WORLDS[world.worldId];
  const wallpaper = worldMeta.imageUrl || '/src/assets/images/desktop_wallpaper_obsidian_1798554305624.jpg';
  const unreadMail = world.emails.filter((e) => !e.read && e.folder === 'inbox').length;
  const unreadMsgs = world.notifications.filter((n) => n.app === 'Messages' && !n.read).length;
  const desktopApps: AppId[] = ['mail', 'browser', 'chat', 'bank', 'social', 'files', 'cloud', 'security', 'network', 'ops', 'logs', 'shop'];

  const handlePointerMove = (e: React.PointerEvent) => {
    if (dragRef.current) {
      const dx = e.clientX - dragRef.current.startX;
      const dy = e.clientY - dragRef.current.startY;
      moveWindow(dragRef.current.id, dragRef.current.origX + dx, dragRef.current.origY + dy);
    } else if (resizeRef.current) {
      const dx = e.clientX - resizeRef.current.startX;
      const dy = e.clientY - resizeRef.current.startY;
      resizeWindow(resizeRef.current.id, resizeRef.current.origW + dx, resizeRef.current.origH + dy);
    }
  };

  const handlePointerUp = () => {
    dragRef.current = null;
    resizeRef.current = null;
  };

  return (
    <div
      className={`relative w-full ${heightClass} rounded-2xl overflow-hidden border border-white/[0.09] bg-[#0a0b10] select-none flex flex-col`}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onPointerCancel={handlePointerUp}
      onPointerLeave={handlePointerUp}
    >
      {/* Distinct per-world wallpaper + subtle tinted vignette */}
      <div
        className="absolute inset-0 bg-cover bg-center opacity-40 pointer-events-none transition-all duration-500"
        style={{ backgroundImage: `url('${wallpaper}')` }}
      />
      <div
        className="absolute inset-0 pointer-events-none"
        style={{
          background: `radial-gradient(circle at top right, ${worldMeta.accentColor}22, transparent 55%), linear-gradient(to top, rgba(9,9,13,0.92), rgba(9,9,13,0.52))`,
        }}
      />

      {/* Desktop Canvas */}
      <div className="relative flex-1 overflow-hidden">
        {/* Desktop Icons Column */}
        <div className="hidden sm:flex absolute top-3 left-3 bottom-3 w-[88px] flex-col flex-wrap gap-1.5 z-10 pointer-events-none">
          {desktopApps.map((appId) => {
            const Icon = APP_ICONS[appId];
            const win = windows.find((w) => w.id === appId);
            const isOpen = Boolean(win?.open && !win?.minimized);
            const badgeCount = appId === 'mail' ? unreadMail : appId === 'chat' ? unreadMsgs : 0;
            return (
              <button
                key={appId}
                onClick={() => openWindow(appId)}
                className={`pointer-events-auto relative w-[78px] py-2 px-1 rounded-xl flex flex-col items-center gap-1 transition-colors ${
                  isOpen ? 'bg-white/14 text-white' : 'hover:bg-white/[0.08] text-slate-300'
                }`}
              >
                <Icon className="w-5 h-5" style={isOpen ? { color: worldMeta.accentColor } : undefined} />
                <span className="text-[11px] leading-tight text-center truncate w-full">
                  {win?.title.split(' ')[0]}
                </span>
                {badgeCount > 0 && (
                  <span className="absolute top-1 right-2 min-w-[16px] h-4 px-1 rounded-full bg-[#EF4444] text-white text-[10px] font-mono flex items-center justify-center">
                    {badgeCount}
                  </span>
                )}
              </button>
            );
          })}
        </div>

        {/* Draggable & Resizable Virtual Windows (full-bleed responsive on narrow screens) */}
        {windows
          .filter((w) => w.open && !w.minimized)
          .map((win) => {
            const Icon = APP_ICONS[win.id];
            const style = win.maximized
              ? { top: 6, left: 6, right: 6, bottom: 6, zIndex: win.z }
              : {
                  top: win.y,
                  left: Math.max(98, win.x),
                  width: `min(${win.w}px, calc(100% - 108px))`,
                  height: `min(${win.h}px, calc(100% - 20px))`,
                  zIndex: win.z,
                };

            return (
              <div
                key={win.id}
                onMouseDown={() => focusWindow(win.id)}
                onTouchStart={() => focusWindow(win.id)}
                style={style}
                className="absolute max-sm:!inset-1.5 max-sm:!w-auto max-sm:!h-auto rounded-xl overflow-hidden border border-white/[0.13] bg-[#101118] shadow-[0_20px_50px_rgba(0,0,0,0.65)] flex flex-col"
              >
                {/* Title Bar */}
                <div
                  onPointerDown={(e) => {
                    if (win.maximized) return;
                    focusWindow(win.id);
                    (e.currentTarget as HTMLElement).setPointerCapture?.(e.pointerId);
                    dragRef.current = {
                      id: win.id,
                      startX: e.clientX,
                      startY: e.clientY,
                      origX: Math.max(98, win.x),
                      origY: win.y,
                    };
                  }}
                  className="h-9 shrink-0 px-3 flex items-center justify-between bg-[#151722] border-b border-white/[0.08] cursor-move touch-none"
                >
                  <div className="flex items-center gap-2 text-xs font-medium text-slate-200 min-w-0">
                    <Icon className="w-3.5 h-3.5 shrink-0" style={{ color: worldMeta.accentColor }} />
                    <span className="truncate">{win.title}</span>
                  </div>
                  <div className="flex items-center gap-1 shrink-0" onPointerDown={(e) => e.stopPropagation()}>
                    <button
                      onClick={() => minimizeWindow(win.id)}
                      className="p-1 rounded hover:bg-white/10 text-slate-400 hover:text-white"
                      aria-label={`Minimize ${win.title}`}
                    >
                      <Minus className="w-3.5 h-3.5" />
                    </button>
                    <button
                      onClick={() => toggleMaximizeWindow(win.id)}
                      className="hidden sm:inline-flex p-1 rounded hover:bg-white/10 text-slate-400 hover:text-white"
                      aria-label={`Maximize ${win.title}`}
                    >
                      {win.maximized ? <Minimize2 className="w-3 h-3" /> : <Maximize2 className="w-3 h-3" />}
                    </button>
                    <button
                      onClick={() => closeWindow(win.id)}
                      className="p-1 rounded hover:bg-red-500/20 text-slate-400 hover:text-red-300"
                      aria-label={`Close ${win.title}`}
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

                {/* App Body */}
                <div className="flex-1 min-h-0 overflow-hidden select-text">
                  {renderAppContent(win.id)}
                </div>

                {/* Corner Resize Grip (desktop/tablet) */}
                {!win.maximized && (
                  <div
                    onPointerDown={(e) => {
                      e.stopPropagation();
                      focusWindow(win.id);
                      (e.currentTarget as HTMLElement).setPointerCapture?.(e.pointerId);
                      resizeRef.current = {
                        id: win.id,
                        startX: e.clientX,
                        startY: e.clientY,
                        origW: win.w,
                        origH: win.h,
                      };
                    }}
                    title="Drag to resize window"
                    className="hidden sm:block absolute bottom-0 right-0 w-4 h-4 cursor-se-resize touch-none"
                    style={{
                      background: 'linear-gradient(135deg, transparent 50%, rgba(255,255,255,0.22) 50%)',
                    }}
                  />
                )}
              </div>
            );
          })}
      </div>

      {/* Virtual Taskbar */}
      <div className="relative z-40 h-11 shrink-0 px-2.5 sm:px-3 flex items-center justify-between gap-2 obsidian-glass border-t border-white/[0.08]">
        <div className="flex items-center gap-1.5 overflow-x-auto min-w-0">
          <button
            onClick={() => openWindow('security')}
            className="px-2.5 py-1.5 rounded-lg text-white text-xs font-medium flex items-center gap-1.5 whitespace-nowrap shrink-0"
            style={{ backgroundColor: `${worldMeta.accentColor}30` }}
          >
            <Shield className="w-3.5 h-3.5" style={{ color: worldMeta.accentColor }} />
            <span className="hidden xs:inline">{worldMeta.shortName}</span>
          </button>
          <div className="w-px h-5 bg-white/10 mx-0.5 shrink-0" />
          {/* Mobile app launcher + active tabs */}
          <div className="flex sm:hidden items-center gap-1">
            {desktopApps.slice(0, 6).map((appId) => {
              const Icon = APP_ICONS[appId];
              return (
                <button
                  key={appId}
                  onClick={() => openWindow(appId)}
                  className="p-1.5 rounded-md bg-white/[0.06] text-slate-200 shrink-0"
                  aria-label={`Open ${appId}`}
                >
                  <Icon className="w-3.5 h-3.5" />
                </button>
              );
            })}
          </div>
          <div className="hidden sm:flex items-center gap-1.5">
            {windows
              .filter((w) => w.open)
              .map((w) => {
                const Icon = APP_ICONS[w.id];
                return (
                  <button
                    key={w.id}
                    onClick={() => focusWindow(w.id)}
                    className={`px-2.5 py-1.5 rounded-lg text-xs flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors ${
                      w.minimized ? 'bg-white/[0.03] text-slate-400' : 'bg-white/10 text-white'
                    }`}
                  >
                    <Icon className="w-3.5 h-3.5" />
                    <span>{w.title.split(' ')[0]}</span>
                  </button>
                );
              })}
          </div>
        </div>

        <div className="flex items-center gap-3 text-xs font-mono tabular-nums text-slate-300 shrink-0">
          <span className="hidden md:inline text-slate-400">
            Posture {world.securityPosture}/100
          </span>
          <span>{world.clockLabel}</span>
        </div>
      </div>
    </div>
  );
}
