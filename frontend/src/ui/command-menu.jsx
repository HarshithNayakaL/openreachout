import React from 'react';
import {CommandPalette,CommandPaletteItem,CommandPaletteSection} from '@/components/base/command-palette/command-palette';
import {Dashboard,ListIcon,MailEdit,Settings,Search,Magic,External} from './icons';
// BoardUI Command Palette, opened with Ctrl/Cmd+K or the top-bar search button.
export function CommandMenu({isOpen,onOpenChange,go,setMode,mode}){
  const run=key=>{const k=String(key);if(k.startsWith('/'))go(k);else if(k==='demo'||k==='live')setMode(k);};
  return <CommandPalette isOpen={isOpen} onOpenChange={onOpenChange} onAction={run} placeholder="Jump to a page or run an action…" aria-label="Command menu">
    <CommandPaletteSection title="Go to">
      <CommandPaletteItem id="/app" icon={Dashboard} description="Describe an audience">Research</CommandPaletteItem>
      <CommandPaletteItem id="/app/lists" icon={ListIcon} description="Saved lead lists">Lists</CommandPaletteItem>
      <CommandPaletteItem id="/app/drafts" icon={MailEdit} description="Edit and send drafts">Drafts</CommandPaletteItem>
      <CommandPaletteItem id="/app/settings" icon={Settings} description="Providers, budget, defaults">Settings</CommandPaletteItem>
    </CommandPaletteSection>
    <CommandPaletteSection title="Actions">
      <CommandPaletteItem id="/app?new" icon={Search} textValue="New research">New research</CommandPaletteItem>
      {mode==='demo'?<CommandPaletteItem id="live" icon={Magic} description="Use configured providers">Switch to live mode</CommandPaletteItem>:<CommandPaletteItem id="demo" icon={Magic} description="Fictional leads, no API calls">Switch to labelled demo</CommandPaletteItem>}
      <CommandPaletteItem id="/" icon={External}>Open the website</CommandPaletteItem>
    </CommandPaletteSection>
  </CommandPalette>;
}
