import React, { useEffect, useRef } from "react";
import { CheckCircle2, X, XCircle } from "lucide-react";

const colours = ["#e6bb60", "#e9dcb9", "#5c986b", "#bc5143", "#b896dd"];

export default function AnswerFeedback({ wrongCount, complete, onDismiss }) {
  const dialog = useRef(null);
  const wrongMessage = `I har besvaret ${wrongCount} spørgsmål forkert.`;
  const title = complete ? "Tillykke, I har løst mysteriet!" : wrongMessage;

  useEffect(() => {
    const element = dialog.current;
    element.showModal();
    return () => element.close();
  }, []);

  function dismiss() {
    dialog.current.close();
    onDismiss();
  }

  return <dialog ref={dialog} className="gw-feedback-dialog" aria-labelledby="gw-feedback-title"
    aria-describedby="gw-feedback-description" onCancel={onDismiss}
    onClick={event => { if (event.target === event.currentTarget) dismiss(); }}>
    {complete && <div className="gw-confetti" aria-hidden="true">{Array.from({ length: 60 }, (_, i) => <span key={i} style={{
      "--x": (i * 37) % 101,
      "--drift": ((i * 53) % 240) - 120,
      "--spin": ((i % 2 ? 1 : -1) * (540 + i * 19)),
      animationDelay: `${(i % 12) * .075}s`,
      animationDuration: `${2.5 + (i % 7) * .2}s`,
      backgroundColor: colours[i % colours.length]
    }} />)}</div>}
    <section className={`gw-paper gw-feedback-panel ${complete ? "gw-feedback-success" : "gw-feedback-retry"}`}>
      <button type="button" className="gw-feedback-close" onClick={dismiss} aria-label="Luk beskeden"><X size={21} /></button>
      <div className="gw-feedback-medallion" aria-hidden="true">{complete ? <CheckCircle2 size={39} /> : <XCircle size={39} />}</div>
      <p className="gw-paper-kicker">EFTERFORSKNINGSARKIVET</p>
      <h2 id="gw-feedback-title">{title}</h2>
      <p id="gw-feedback-description">{complete
        ? "Alle tre spørgsmål er besvaret korrekt. Sagen er opklaret, og jeres afslutning er gemt."
        : "Undersøg sporene, og prøv igen i notesbogen."}</p>
      <button type="button" className="gw-gold-button" autoFocus onClick={dismiss}>{complete ? "Se jeres afslutning" : "Tilbage til notesbogen"}</button>
    </section>
  </dialog>;
}
