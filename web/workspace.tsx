"use client";

import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { AudioLines, BookOpen, ChevronDown, ClipboardList, FolderClosed, House, Info, UsersRound } from "lucide-react";
import { createContext, useContext, useEffect, useReducer, type Dispatch, type ReactNode } from "react";
import { demoReducer, initialDemo, type Demo } from "./demo";
import { actors, family, patients, type ActorId, type PersonId } from "./fixtures";

const navigation = [
  { href: "/", title: "Home", icon: House },
  { href: "/vault", title: "Vault", mobile: "Records", icon: FolderClosed },
  { href: "/memory", title: "Memory", icon: BookOpen },
  { href: "/ask", title: "Ask Parchi", mobile: "Ask", icon: AudioLines },
  { href: "/circle", title: "Circle", mobile: "Family", icon: UsersRound },
  { href: "/care", title: "Care", icon: ClipboardList },
];
const mobileOrder = [0, 1, 3, 5, 4];
const DemoContext = createContext<{ state: Demo; dispatch: Dispatch<Parameters<typeof demoReducer>[1]> } | null>(null);
export function useDemo() {
  const context = useContext(DemoContext);
  if (!context) throw new Error("Parchi workspace unavailable");
  return context;
}
const storageKey = "parchi-phase1-v1";
type WorkspaceState = { demo: Demo; ready: boolean };
type WorkspaceAction = Parameters<typeof demoReducer>[1] | { type: "restore"; demo: Demo };
function workspaceReducer(state: WorkspaceState, action: WorkspaceAction): WorkspaceState {
  return action.type === "restore" ? { demo: action.demo, ready: true } :
    { ...state, demo: demoReducer(state.demo, action) };
}

export function Avatar({ person, size = "normal" }: { person: PersonId; size?: "normal" | "small" }) {
  const member = family[person];
  return <span aria-hidden="true" className={`avatar ${member.color} ${size}`}>{member.initials}</span>;
}
export function PatientPicker() {
  const { state, dispatch } = useDemo();
  return <label className="select-wrap">
    <span className="sr-only">Active patient</span>
    <select value={state.patient} onChange={(event) => dispatch({ type: "patient", patient: event.target.value as PersonId })}>
      {patients.map((person) => <option key={person} value={person}>{family[person].name}</option>)}
    </select><ChevronDown size={14} aria-hidden="true" />
  </label>;
}
export function Workspace({ children }: { children: ReactNode }) {
  const [{ demo: state, ready }, dispatch] = useReducer(workspaceReducer, { demo: initialDemo, ready: false });
  const path = usePathname();
  useEffect(() => {
    let demo = initialDemo;
    try {
      const stored = localStorage.getItem(storageKey);
      if (stored) demo = { ...initialDemo, ...JSON.parse(stored) as Demo };
    } catch { /* An unavailable browser store starts a fresh demo. */ }
    dispatch({ type: "restore", demo });
  }, []);
  useEffect(() => {
    if (ready) {
      try { localStorage.setItem(storageKey, JSON.stringify(state)); }
      catch { /* The demo remains usable in memory. */ }
    }
  }, [ready, state]);

  function navLink(index: number, mobile = false) {
    const { href, title, icon: Icon, mobile: short } = navigation[index];
    const active = href === "/" ? path === "/" : path.startsWith(href) || (mobile && index === 1 && path === "/memory");
    return <Link key={href} href={href} aria-current={active ? "page" : undefined} className={`nav-link ${index === 3 ? "voice-nav" : ""}`}><Icon size={19} strokeWidth={1.75} aria-hidden="true" /><span>{mobile ? short ?? title : title}</span></Link>;
  }
  return <DemoContext.Provider value={{ state, dispatch }}>
    <a className="skip" href="#workspace-main">Skip to content</a>
    <div className="app-frame">
      <aside className="sidebar">
        <Link href="/" className="logo" aria-label="Parchi home"><Image src="/brand/wordmark.svg" width={128} height={37} alt="parchi." priority /></Link>
        <div className="side-rule" />
        <nav aria-label="Workspace">{navigation.map((_, index) => navLink(index))}</nav>
        <div className="sidebar-foot"><Info size={17} aria-hidden="true" /><div><strong>Fictional demo</strong><p>Keep real health records out of this workspace.</p></div></div>
      </aside>
      <div className="workspace">
        <header className="topbar">
          <Link href="/" className="mobile-logo" aria-label="Parchi home"><Image src="/brand/mark.svg" width={27} height={31} alt="" priority /></Link>
          <span className="workspace-name"><UsersRound size={16} aria-hidden="true" /> Family workspace</span>
          <div className="top-controls">
            <span className="demo-label"><span /> <span>Demo mode</span></span>
            <div className="identity"><Avatar person={state.actor} size="small" />
              <label className="select-wrap"><span className="sr-only">Demo identity</span>
                <select value={state.actor} onChange={(event) => dispatch({ type: "actor", actor: event.target.value as ActorId })}>
                  {actors.map((actor) => <option key={actor} value={actor}>{family[actor].name}</option>)}
                </select><ChevronDown size={14} aria-hidden="true" />
              </label>
            </div>
          </div>
        </header>
        <main id="workspace-main" tabIndex={-1} className="main" aria-busy={!ready}>{ready ? children : <p role="status">Opening the demo workspace…</p>}</main>
      </div>
      <nav className="mobile-nav" aria-label="Mobile workspace">{mobileOrder.map((index) => navLink(index, true))}</nav>
    </div>
  </DemoContext.Provider>;
}
