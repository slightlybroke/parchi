"use client";

import { useCallback, useEffect, useRef, useState } from "react";

export type VoiceLanguage = "hi-IN" | "en-IN";
type SpeechResult = { isFinal: boolean; 0: { transcript: string } };
type Recognition = {
  lang: string;
  interimResults: boolean;
  continuous: boolean;
  onstart: (() => void) | null;
  onend: (() => void) | null;
  onerror: ((event: { error: string }) => void) | null;
  onresult: ((event: { results: ArrayLike<SpeechResult> }) => void) | null;
  start(): void;
  stop(): void;
  abort(): void;
};
type RecognitionWindow = Window & {
  SpeechRecognition?: new () => Recognition;
  webkitSpeechRecognition?: new () => Recognition;
};
type Callbacks = {
  start: () => void; end: () => void; error: (code: string) => void;
  transcript: (final: string, interim: string) => void;
};
type VoiceSession = { start(): void; stop(): void; dispose(): void };
export type VoiceProvider = {
  supported(): boolean;
  create(language: VoiceLanguage, callbacks: Callbacks): VoiceSession;
};

function constructorForBrowser() {
  if (typeof window === "undefined") return;
  const browser = window as RecognitionWindow;
  return browser.SpeechRecognition ?? browser.webkitSpeechRecognition;
}

export const browserVoice: VoiceProvider = {
  supported: () => window.isSecureContext && Boolean(constructorForBrowser()),
  create(language, callbacks) {
    const Constructor = constructorForBrowser();
    if (!Constructor) throw new Error("unsupported");
    const recognition = new Constructor();
    recognition.lang = language;
    recognition.interimResults = true;
    recognition.continuous = false;
    recognition.onstart = callbacks.start;
    recognition.onend = callbacks.end;
    recognition.onerror = (event) => callbacks.error(event.error);
    recognition.onresult = (event) => {
      let final = "";
      let interim = "";
      for (const item of Array.from(event.results)) {
        if (item.isFinal) final += ` ${item[0].transcript}`;
        else interim += ` ${item[0].transcript}`;
      }
      callbacks.transcript(final.trim(), interim.trim());
    };
    return {
      start: () => recognition.start(),
      stop: () => recognition.stop(),
      dispose() {
        recognition.onstart = recognition.onend = recognition.onerror = recognition.onresult = null;
        try { recognition.abort(); } catch { /* Already ended. */ }
      },
    };
  },
};

const errorText: Record<string, string> = {
  unsupported: "Speech recognition is unavailable in this browser. You can type your question.",
  "not-allowed": "Microphone permission was denied. Check your site settings or type your question.",
  "service-not-allowed": "Your browser has blocked speech recognition. You can type your question.",
  "audio-capture": "No microphone is available. Check your input device or type your question.",
  "no-speech": "No speech was detected. Try again or type your question.",
  network: "The browser speech service could not connect. Try again or type your question.",
  "language-not-supported": "This recognition language is unavailable. Choose another language or type your question.",
};

export function useVoice(language: VoiceLanguage, complete: (text: string) => void, provider = browserVoice) {
  const [phase, setPhase] = useState<"idle" | "starting" | "listening" | "finishing">("idle");
  const [interim, setInterim] = useState("");
  const [error, setError] = useState("");
  const active = useRef<{ session: VoiceSession; timer?: number; final: string } | null>(null);

  function release() {
    const current = active.current;
    active.current = null;
    if (current) {
      window.clearTimeout(current.timer);
      current.session.dispose();
    }
  }
  useEffect(() => () => release(), []);

  function finish(code?: string) {
    if (!active.current) return;
    const text = active.current.final;
    release();
    setPhase("idle");
    setInterim("");
    if (code) setError(errorText[code] ?? "Speech recognition ended unexpectedly. Try again or type your question.");
    else if (!text) setError(errorText["no-speech"]);
    if (text) complete(text.slice(0, 240));
  }

  function stop() {
    const current = active.current;
    if (!current) return;
    setPhase("finishing");
    window.clearTimeout(current.timer);
    current.timer = window.setTimeout(() => finish(), 2500);
    try { current.session.stop(); } catch { finish(); }
  }

  function start() {
    if (active.current) return;
    setError("");
    setInterim("");
    if (!provider.supported()) {
      setError(errorText.unsupported);
      return;
    }
    try {
      const session = provider.create(language, {
        start: () => { if (active.current) setPhase("listening"); },
        end: () => finish(),
        error: (code) => finish(code),
        transcript: (final, partial) => {
          if (!active.current) return;
          active.current.final = final;
          setInterim([final, partial].filter(Boolean).join(" ").slice(0, 240));
        },
      });
      active.current = { session, final: "", timer: window.setTimeout(stop, 25000) };
      setPhase("starting");
      session.start();
    } catch (failure) {
      if (active.current) finish(failure instanceof DOMException && failure.name === "NotAllowedError" ? "not-allowed" : "unavailable");
      else setError("Speech recognition cannot start. You can type your question.");
    }
  }
  function cancel() {
    release();
    setPhase("idle");
    setInterim("");
  }
  return { phase, interim, error, start, stop, cancel };
}

export function usePlayback() {
  const utterance = useRef<SpeechSynthesisUtterance | null>(null);
  const [playing, setPlaying] = useState(false);
  const [error, setError] = useState("");
  const cancel = useCallback(() => {
    if (!utterance.current) return;
    utterance.current.onend = utterance.current.onerror = null;
    utterance.current = null;
    window.speechSynthesis.cancel();
  }, []);
  useEffect(() => () => cancel(), [cancel]);
  useEffect(() => { window.speechSynthesis?.getVoices(); }, []);
  const stop = useCallback(() => {
    cancel();
    setPlaying(false);
  }, [cancel]);
  function play(text: string, language: VoiceLanguage) {
    stop();
    setError("");
    if (!("speechSynthesis" in window) || !("SpeechSynthesisUtterance" in window)) {
      setError("Spoken playback is unavailable in this browser.");
      return;
    }
    const voices = window.speechSynthesis.getVoices().filter((voice) => voice.localService);
    const voice = voices.find((voice) => voice.lang.toLowerCase() === language.toLowerCase()) ??
      voices.find((voice) => voice.lang.toLowerCase().split("-")[0] === language.split("-")[0]);
    if (!voice) {
      setError(`A local ${language === "hi-IN" ? "Hindi" : "English"} voice is unavailable. The summary is available in text.`);
      return;
    }
    const speech = new SpeechSynthesisUtterance(text);
    utterance.current = speech;
    speech.lang = voice.lang;
    speech.voice = voice;
    speech.onend = () => { utterance.current = null; setPlaying(false); };
    speech.onerror = () => {
      utterance.current = null;
      setPlaying(false);
      setError("Spoken playback failed. The summary is available in text.");
    };
    setPlaying(true);
    window.speechSynthesis.speak(speech);
  }
  return { playing, error, play, stop };
}
