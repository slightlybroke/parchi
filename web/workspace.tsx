"use client";

import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { AudioLines, BookOpen, ChevronDown, ClipboardList, FolderClosed, House, Info, UsersRound } from "lucide-react";
import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { ApiError, openWorkspace, subscribeBackendWake, updateWorkspace } from "./api";
import type { Action, Demo, Snapshot } from "./demo";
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
const DemoContext = createContext<{ state: Demo; dispatch: (action: Action) => Promise<{ id?: string } | undefined> } | null>(null);
export function useDemo() {
  const context = useContext(DemoContext);
  if (!context) throw new Error("Parchi workspace unavailable");
  return context;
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
      {patients.map((person) => <option key={person} value={person}>{state.family[person].name}</option>)}
    </select><ChevronDown size={14} aria-hidden="true" />
  </label>;
}
export function Workspace({ children }: { children: ReactNode }) {
  const [snapshot, setSnapshot] = useState<Snapshot>();
  const [patient, setPatient] = useState<PersonId>("papa");
  const [error, setError] = useState("");
  const [offline, setOffline] = useState(false);
  const [switching, setSwitching] = useState(false);
  const [saving, setSaving] = useState(false);
  const [waking, setWaking] = useState(false);
  const [retry, setRetry] = useState(0);
  const pending = useRef(false);
  const reading = useRef<AbortController | null>(null);
  const state = snapshot && { ...snapshot, patient };
  const path = usePathname();
  useEffect(() => {
    function refresh() {
      if (pending.current) return;
      reading.current?.abort();
      const controller = new AbortController();
      reading.current = controller;
      openWorkspace(controller.signal).then((data) => {
        if (!controller.signal.aborted) {
          setSnapshot(data);
          setOffline(false);
        }
      }).catch(() => {
        if (!controller.signal.aborted) {
          setSnapshot(undefined);
          setOffline(true);
        }
      });
    }
    refresh();
    window.addEventListener("focus", refresh);
    const timer = window.setInterval(() => { if (document.visibilityState === "visible") refresh(); }, 15000);
    return () => {
      reading.current?.abort();
      window.removeEventListener("focus", refresh);
      window.clearInterval(timer);
    };
  }, [path, retry]);

  async function dispatch(action: Action) {
    if (action.type === "patient") {
      setPatient(action.patient);
      return {};
    }
    if (!state || pending.current) return;
    reading.current?.abort();
    pending.current = true;
    setSaving(true);
    setError("");
    if (action.type === "actor") setSwitching(true);
    try {
      const result = await updateWorkspace(state, action);
      setSnapshot(result.snapshot);
      return { id: result.id };
    } catch (failure) {
      if (!(failure instanceof ApiError) || failure.status === 401 || failure.status >= 500 || action.type === "actor") {
        setSnapshot(undefined);
      }
      setError(failure instanceof ApiError ? failure.message : "The Parchi service is unavailable. Try again.");
    } finally {
      pending.current = false;
      setSwitching(false);
      setSaving(false);
    }
  }

  useEffect(() => subscribeBackendWake(setWaking), []);

  function navLink(index: number, mobile = false) {
    const { href, title, icon: Icon, mobile: short } = navigation[index];
    const active = href === "/" ? path === "/" : path.startsWith(href) || (mobile && index === 1 && path === "/memory");
    return <Link key={href} href={href} aria-current={active ? "page" : undefined} className={`nav-link ${index === 3 ? "voice-nav" : ""}`}><Icon size={19} strokeWidth={1.75} aria-hidden="true" /><span>{mobile ? short ?? title : title}</span></Link>;
  }
  return <DemoContext.Provider value={state ? { state, dispatch } : null}>
    <a className="skip" href="#workspace-main">Skip to content</a>
    {waking && (
      <div className="wake-banner" role="status" aria-live="polite">
        Backend is waking up from sleep — this can take up to 30 seconds on first load…
      </div>
    )}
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
            {state && <div className="identity"><Avatar person={state.actor} size="small" />
              <label className="select-wrap"><span className="sr-only">Demo identity</span>
                <select disabled={saving} value={state.actor} onChange={(event) => dispatch({ type: "actor", actor: event.target.value as ActorId })}>
                  {actors.map((actor) => <option key={actor} value={actor}>{state.family[actor].name}</option>)}
                </select><ChevronDown size={14} aria-hidden="true" />
              </label>
            </div>}
          </div>
        </header>
        <main id="workspace-main" tabIndex={-1} className="main" aria-busy={switching || (!state && !error && !offline)}>
          {(offline || error) && <p role="alert" className="notice denied">{offline ? "The Parchi service is unavailable. Try again." : error}</p>}
          {!state && (offline || error) && <button className="button secondary" onClick={() => { setOffline(false); setError(""); setRetry(retry + 1); }}>Retry workspace</button>}
          {state && !switching ? children : !error && !offline && <p role="status">Opening the demo workspace…</p>}
        </main>
      </div>
      <nav className="mobile-nav" aria-label="Mobile workspace">{mobileOrder.map((index) => navLink(index, true))}</nav>
    </div>
  </DemoContext.Provider>;
}
