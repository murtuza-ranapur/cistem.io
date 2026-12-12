/**
 * The top bar: title, save status, verdict and the toolbar. On a narrow screen it is one row: the title becomes a
 * button that lists the diagrams, and all but undo and redo moves under a "more" button (see Header.css).
 */
import { goHome, useRoute } from '../home/route';
import { useLoadView } from '../store/loadView';
import { copyImage } from '../store/imageExport';
import { useEffect, useRef, useState } from 'react';
import { useEditor, changeMeta, undo, redo } from '../store/editor';
import { useHistory } from '../store/history';
import * as history from '../store/history';
import { useCloud, saveNow, signIn, type SyncStatus } from '../store/cloud';
import { useUi, togglePanel } from '../store/ui';
import { useTabs, activate, canClose, closeTab, newTab } from '../store/tabs';
import { openDrawer, signOutHere, copyView } from '../store/projects';
import { fitView, organise } from '../store/commands';
import { diagram } from '../diagrams';
import { Icon, IconButton } from './Icon';
import { useDismiss } from './hooks';
import { openMenu, type MenuItem } from './Menu';
import { promptDialog } from './Dialogs';
import { NEW_ITEMS } from './TabBar';
import { TimerButton } from '../timer/Timer';
import { startTimer, stopTimer, useTimer } from '../timer/store';

export function Header() {
  const kind = useEditor(s => s.open.kind);
  const m = diagram(kind);
  const { canUndo, canRedo } = useHistory();
  const panelOpen = useUi(s => s.panelOpen);
  return (
    <header id="top">
      <button type="button" id="homeBtn" className="brand" title="Home page" aria-label="cistem.dev home page" onClick={goHome}><span className="logo" /><span className="name">cistem<span className="tld">.dev</span></span></button>
      <ProjectSwitcher />
      <TitleInput />
      <TitleButton />
      {m.HeaderInfo && <m.HeaderInfo />}
      <SyncButton />
      <VerdictBadge />
      <div className="actions">
        <IconButton id="undoBtn" icon="ic-undo" label="Undo" title="Undo (⌘Z)" onClick={undo} disabled={!canUndo} />
        <IconButton id="redoBtn" icon="ic-redo" label="Redo" title="Redo (⌘⇧Z)" onClick={redo} disabled={!canRedo} />
        <span className="sep" />
        <IconButton id="layoutBtn" icon="ic-organise" label="Auto-organise" title="Auto-organise (O)" onClick={organise} />
        <IconButton id="zfit" icon="ic-fit" label="Fit to view" title="Fit to view (⌘0)" onClick={() => fitView()} />
        <IconButton id="panelBtn" icon="ic-panel" label="Toggle details panel" title="Details panel (I)" onClick={togglePanel} className={panelOpen ? 'on' : ''} />
        {m.Tools && <m.Tools />}
        <span className="sep" />
        <TimerButton />
        <ShareButton />
        <IconButton id="copyImageBtn" icon="ic-camera" label="Copy as image" title="Copy as image (⌘⇧C) — paste into Confluence, docs, slides" onClick={() => void copyImage()} />
        <IconButton id="ioBtn" icon="ic-save" label="Export or import" title="Export / import JSON" onClick={() => useUi.setState({ ioOpen: 'export' })} />
        <span className="sep" />
        <Account />
        <MoreButton />
      </div>
    </header>
  );
}

/** The open project's name: opens the projects drawer. A shared link shows "view only" and a way to copy it. */
function ProjectSwitcher() {
  const p = useTabs(s => s.project);
  const drawer = useUi(s => s.drawerOpen);
  const user = useCloud(s => s.user);
  return (
    <>
      <button type="button" id="drawerBtn" className={'switcher' + (drawer ? ' on' : '')} aria-haspopup="true" aria-expanded={drawer}
        title="Projects" onClick={() => (drawer ? useUi.setState({ drawerOpen: false }) : openDrawer())}>
        <Icon name="ic-folder" /><span className="sw-title">{p?.title ?? 'Projects'}</span>
      </button>
      {p?.scope === 'view' && (
        <>
          <span className="tag viewonly">view only</span>
          <button type="button" id="copyView" className="small primary" title={user ? 'Copy into your account' : 'Copy into this browser'} onClick={() => void copyView()}>Make a copy</button>
        </>
      )}
    </>
  );
}

/** The diagram's title: typing is one undo step; Escape puts the old title back; it can't be left blank. */
function TitleInput() {
  const title = useEditor(s => s.meta.title);
  const kind = useEditor(s => s.open.kind);
  const readonly = useCloud(s => s.status === 'readonly');
  const [draft, setDraft] = useState<{ value: string; before: string } | null>(null);
  const untitled = diagram(kind).untitled;
  const home = useRoute(s => s.view === 'home');
  useEffect(() => { document.title = home ? 'cistem.dev · System design that shows where it breaks' : `${title} · cistem.dev`; }, [title, home]);
  const set = (t: string) => changeMeta(m => { m.title = t.trim() || untitled; });
  return (
    <input id="title" className="title" type="text" aria-label="Diagram title" placeholder={untitled} readOnly={readonly}
      value={draft?.value ?? title}
      onFocus={() => { history.begin(); setDraft({ value: title, before: title }); }}
      onChange={e => { setDraft(d => d && { ...d, value: e.target.value }); set(e.target.value); }}
      onKeyDown={e => {
        if (e.key === 'Escape' && draft) { set(draft.before); setDraft(d => d && { ...d, value: d.before }); }
        if (e.key === 'Enter' || e.key === 'Escape') e.currentTarget.blur();
      }}
      onBlur={() => { setDraft(null); history.end(); }}
    />
  );
}

/** On a narrow screen, the title: a chip floating over the canvas. Tap it for the open diagrams, a new one, or to rename or close this one. */
function TitleButton() {
  const title = useEditor(s => s.meta.title);
  const kind = useEditor(s => s.open.kind);
  const { list, active, project } = useTabs();
  const readonly = project?.scope === 'view';
  const rename = async () => {
    const t = await promptDialog({ title: 'Rename diagram', label: 'Title', value: title, confirm: 'Rename' });
    if (t?.trim()) changeMeta(m => { m.title = t.trim(); });
  };
  const items = (): MenuItem[] => [
    ...list.map(t => ({ label: t.title || 'Untitled', id: 'd-' + t.key, checked: t.key === active, run: () => void activate(t.key) })),
    ...(readonly ? [] : [
      { label: 'New diagram', id: 'd-new', sep: true, items: () => NEW_ITEMS.map(it => ({ label: it.title, id: 'd-new-' + it.kind, run: () => void newTab(it.kind) })) },
      { label: 'Rename…', id: 'd-rename', run: () => void rename() },
    ]),
    { label: 'Close this diagram', id: 'd-close', disabled: !canClose(), run: () => void closeTab(active) },
    { label: 'All projects…', id: 'd-projects', sep: true, run: openDrawer },
    { label: 'Home page', id: 'd-home', run: goHome },
  ];
  return (
    <button type="button" id="titleBtn" className="title-btn" aria-haspopup="menu" aria-label={`${title}, ${diagram(kind).label} diagram. Switch diagram`}
      onClick={e => openMenu(e.currentTarget, 'Diagrams', items())}>
      <span className="logo" aria-hidden="true" /><span className="tb-text">{title}</span>
      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M6 9l6 6 6-6" /></svg>
    </button>
  );
}

/** On a narrow screen, everything in the toolbar but undo and redo. */
function MoreButton() {
  const panelOpen = useUi(s => s.panelOpen);
  const { status, user } = useCloud();
  const [text] = SYNC_TEXT[status](!!user);
  const viewOnly = useTabs(s => s.project?.scope === 'view');
  const timerOn = useTimer(t => t.state !== 'off');
  const timer = async () => {
    const minutes = Number(await promptDialog({ title: 'Start a timer', label: 'Minutes', value: '45', confirm: 'Start' }));
    if (minutes > 0) startTimer(minutes * 60e3);
  };
  const share = () => { if (!user) { signIn(); return; } useUi.setState({ shareOpen: {} }); };
  const items = (): MenuItem[] => [
    ...(viewOnly ? [{ label: 'Make a copy (this one is view only)', id: 'm-copy', run: () => void copyView() }] : []),
    { label: 'Fit to view', id: 'm-fit', run: () => fitView() },
    { label: 'Auto-organise', id: 'm-organise', run: organise },
    { label: 'Details panel', id: 'm-panel', checked: panelOpen, run: togglePanel },
    { label: 'Share', id: 'm-share', sep: true, run: share },
    { label: 'Copy as image', id: 'm-image', run: () => void copyImage() },
    { label: 'Export or import', id: 'm-io', run: () => useUi.setState({ ioOpen: 'export' }) },
    timerOn ? { label: 'Stop the timer', id: 'm-timer', run: stopTimer } : { label: 'Start a timer…', id: 'm-timer', run: () => void timer() },
    { label: `Save now (${text})`, id: 'm-save', sep: true, disabled: !(status === 'dirty' || status === 'error'), run: () => void saveNow() },
    user ? { label: `Sign out ${user.login}`, id: 'm-signout', run: () => void signOutHere() } : { label: 'Sign in with GitHub', id: 'm-signin', run: signIn },
  ];
  return (
    <button type="button" id="moreBtn" className="icon" aria-haspopup="menu" aria-label="More" title="More" onClick={e => openMenu(e.currentTarget, 'More', items())}>
      <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="5" cy="12" r="1.4" /><circle cx="12" cy="12" r="1.4" /><circle cx="19" cy="12" r="1.4" /></svg>
    </button>
  );
}

const SYNC_TEXT: Record<SyncStatus, (signedIn: boolean) => [string, string]> = {
  local: () => ['in this browser', 'Saved in this browser only. Sign in to keep your projects in your account.'],
  saved: () => ['saved', 'All changes saved'],
  saving: () => ['saving…', 'Saving…'],
  dirty: () => ['unsaved', 'Changes pending'],
  conflict: () => ['conflict', 'Changed elsewhere'],
  error: () => ['retry save', 'Save failed. Click to retry.'],
  readonly: () => ['read-only', 'Shared link: you are viewing a copy'],
};
function SyncButton() {
  const { status, detail, user } = useCloud();
  const [text, tip] = SYNC_TEXT[status](!!user);
  const canSave = status === 'dirty' || status === 'error';
  return (
    <button type="button" className={'sync ' + status} id="sync" title={detail || tip} onClick={() => canSave && void saveNow()}>
      <span className="sdot" /><span id="syncText">{text}</span>
    </button>
  );
}

function VerdictBadge() {
  const open = useEditor(s => s.open);
  useLoadView(st => st.on);   // the system verdict follows the load switch
  const v = diagram(open.kind).verdict(open.doc as never);
  if (!v) return null;
  return (
    <div className={'verdict ' + v.status + (v.className ? ' ' + v.className : '')} id="verdictWrap" title={v.title}>
      <span className="dot" /><span id="verdict">{v.text}</span><span id="lat" className="lat">{v.detail ?? ''}</span>
    </div>
  );
}

function ShareButton() {
  const open = () => { if (!useCloud.getState().user) { signIn(); return; } useUi.setState({ shareOpen: {} }); };
  return <IconButton id="shareBtn" icon="ic-share" label="Share" title="Share" onClick={open} />;
}

function Account() {
  const user = useCloud(s => s.user);
  const [menu, setMenu] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null), btnRef = useRef<HTMLButtonElement>(null);
  useDismiss(menuRef, menu, () => setMenu(false), btnRef);
  if (!user) {
    return (
      <button type="button" id="signInBtn" className="signin" aria-label="Sign in with GitHub" onClick={signIn}>
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d={GITHUB} /></svg>
        <span>Sign in<span className="long"> with GitHub</span></span>
      </button>
    );
  }
  return (
    <>
      <button type="button" ref={btnRef} id="accountBtn" className="account" aria-label="Account" onClick={() => setMenu(v => !v)}>
        <img id="avatar" alt="" width={24} height={24} src={user.avatarUrl || ''} /><span id="login">{user.login}</span>
      </button>
      {menu && (
        <div id="accountMenu" className="menu" ref={menuRef}>
          <div className="menu-head" id="accountName">{user.name || user.login}</div>
          <button type="button" id="signOutBtn" className="menu-item" onClick={() => { setMenu(false); void signOutHere(); }}>Sign out</button>
        </div>
      )}
    </>
  );
}

const GITHUB = 'M12 2C6.5 2 2 6.6 2 12.3c0 4.5 2.9 8.4 6.8 9.7.5.1.7-.2.7-.5v-1.9c-2.8.6-3.4-1.2-3.4-1.2-.5-1.2-1.1-1.5-1.1-1.5-.9-.6.1-.6.1-.6 1 .1 1.5 1 1.5 1 .9 1.6 2.4 1.1 3 .9.1-.7.4-1.1.6-1.4-2.2-.3-4.6-1.1-4.6-5.1 0-1.1.4-2 1-2.7-.1-.3-.4-1.3.1-2.7 0 0 .8-.3 2.8 1a9.4 9.4 0 0 1 5 0c1.9-1.3 2.8-1 2.8-1 .5 1.4.2 2.4.1 2.7.6.7 1 1.6 1 2.7 0 4-2.4 4.8-4.6 5.1.4.3.7 1 .7 1.9v2.8c0 .3.2.6.7.5A10.2 10.2 0 0 0 22 12.3C22 6.6 17.5 2 12 2z';
