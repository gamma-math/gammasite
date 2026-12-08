import React, { useCallback, useEffect, useRef, useState, useMemo } from "react";
import { ArrowLeft, ArrowRight, BookOpen, Check, CheckCircle2, Feather, KeyRound, Landmark, LockKeyhole, LogOut, Mail, Minus, Plane, Plus, Printer, RefreshCw, ShieldCheck, X, XCircle } from "lucide-react";
import { gameApi, newRequestId } from "./api.js";
import AnswerFeedback from "./AnswerFeedback.jsx";
import "./guesswho.css";

const ROOT = "/entertainment/guesswho2026";
const locationState = () => ({ path: window.location.pathname.slice(ROOT.length).replace(/\/$/, "") || "/", search: window.location.search });
function navigate(path, replace = false) {
  window.history[replace ? "replaceState" : "pushState"]({}, "", ROOT + path);
  window.dispatchEvent(new Event("guesswho:navigate"));
  window.scrollTo({ top: 0, behavior: "instant" });
}
function GameLink({ to, children, className = "", ...props }) {
  return <a href={ROOT + to} className={className} {...props} onClick={e => {
    if (e.button === 0 && !e.metaKey && !e.ctrlKey && !e.shiftKey && !e.altKey) { e.preventDefault(); navigate(to); }
  }}>{children}</a>;
}
const time = value => value ? new Intl.DateTimeFormat("da-DK", { timeZone: "Europe/Copenhagen", day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit", second: "2-digit" }).format(new Date(value)) : "—";
const flightDate = value => new Intl.DateTimeFormat("da-DK", { day: "numeric", month: "long", year: "numeric" }).format(new Date(`${value}T12:00:00`));
function ErrorMessage({ children }) { return children ? <p className="gw-error" role="alert"><XCircle size={17} />{children}</p> : null; }
function GoldButton({ children, busy, ...props }) { return <button {...props} className="gw-gold-button" disabled={busy || props.disabled}>{children}{busy ? <RefreshCw size={18} className="gw-spin" /> : <ArrowRight size={19} />}</button>; }
function Ornament() { return <div className="gw-ornament" aria-hidden="true"><span /><Landmark size={26} /><span /></div>; }
function PageHeading({ eyebrow, title, children }) { return <header className="gw-page-heading"><p className="gw-eyebrow">{eyebrow}</p><h1>{title}</h1>{children && <p className="gw-lead">{children}</p>}</header>; }

export default function GuessWhoApp() {
  const [route, setRoute] = useState(locationState);
  const [session, setSession] = useState(null);
  const [error, setError] = useState("");
  const refresh = useCallback(async () => {
    try { setSession(await gameApi.session()); setError(""); }
    catch (e) { setError(e.message); }
  }, []);
  useEffect(() => {
    const originalTitle = document.title;
    document.title = "Guess Who? · GamMa Julefrokost 2026";
    document.body.classList.add("gw-active");
    const changed = () => setRoute(locationState());
    const focus = () => { if (!document.hidden) refresh(); };
    window.addEventListener("popstate", changed);
    window.addEventListener("guesswho:navigate", changed);
    window.addEventListener("focus", focus);
    document.addEventListener("visibilitychange", focus);
    refresh();
    const interval = window.setInterval(focus, 15000);
    return () => {
      document.title = originalTitle;
      document.body.classList.remove("gw-active");
      window.removeEventListener("popstate", changed);
      window.removeEventListener("guesswho:navigate", changed);
      window.removeEventListener("focus", focus);
      document.removeEventListener("visibilitychange", focus);
      window.clearInterval(interval);
    };
  }, [refresh]);
  useEffect(() => {
    if (!session) return;
    if (!session.isAuthenticated && route.path !== "/") navigate("/", true);
    else if (session.isAuthenticated && !session.doorUnlocked && route.path !== "/door") navigate("/door", true);
    else if (session.doorUnlocked && ["/", "/door"].includes(route.path)) navigate("/desk", true);
  }, [session, route.path]);
  async function logout() {
    try { await gameApi.logout(); setSession({ isAuthenticated: false }); navigate("/"); }
    catch (e) { setError(e.message); }
  }
  const update = state => { setSession(state); setError(""); };
  let page;
  if (!session) page = <section className="gw-loading"><Ornament /><h1>Arkivet åbnes …</h1>{error ? <><ErrorMessage>{error}</ErrorMessage><button className="gw-text-button" onClick={refresh}>Prøv igen</button></> : <RefreshCw className="gw-spin" />}</section>;
  else if (!session.isAuthenticated) page = <LoginPage onLogin={update} />;
  else if (!session.doorUnlocked) page = <DoorPage session={session} onState={update} />;
  else if (route.path === "/tickets") page = <TicketsPage search={route.search} />;
  else if (route.path === "/questions") page = <QuestionsPage session={session} onState={update} refresh={refresh} />;
  else if (route.path === "/admin") page = session.team.isAdmin ? <AdminPage /> : <section className="gw-paper gw-message"><h1>Kun for arrangører</h1><GameLink to="/desk">Tilbage til skrivebordet</GameLink></section>;
  else if (["/desk", "/", "/door"].includes(route.path)) page = <DeskPage session={session} />;
  else page = <section className="gw-paper gw-message"><h1>Denne side findes ikke i arkivet</h1><GameLink to="/desk">Tilbage til skrivebordet</GameLink></section>;
  return <div className="gw-app">
    <header className="gw-topbar"><a className="gw-brand" href="/"><Landmark size={31} /><span>GamMa</span></a><span className="gw-edition">JULEFROKOST 2026</span>
      {session?.isAuthenticated && <div className="gw-team-nav"><span>{session.team.name}</span><button aria-label="Log ud" title="Log ud" onClick={logout}><LogOut size={18} /></button></div>}
    </header>
    {session && error && <div className="gw-global-error"><ErrorMessage>{error}</ErrorMessage><button onClick={refresh}>Prøv igen</button></div>}
    <main className="gw-main">{page}</main>
    <footer className="gw-footer"><span>INSTITUTTETS EFTERFORSKNINGSARKIV</span><span>SAG 2026 / DET SIDSTE MANUSKRIPT</span></footer>
  </div>;
}

function LoginPage({ onLogin }) {
  const [name, setName] = useState("");
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  async function submit(e) {
    e.preventDefault(); setBusy(true); setError("");
    try { onLogin(await gameApi.login(name.trim(), code)); }
    catch (err) { setError(err.message); }
    finally { setBusy(false); }
  }
  return <section className="gw-login-page"><Ornament /><h1 className="gw-game-title">GUESS WHO?</h1><p className="gw-subtitle">Det sidste manuskript</p>
    <p className="gw-intro">Et forskningsophold er endt brat.<br className="gw-mobile-break" /> Saml sporene, og find sandheden.</p>
    <form className="gw-paper gw-login-form" onSubmit={submit}><div className="gw-wax" aria-hidden="true"><Landmark size={24} /></div>
      <p className="gw-paper-kicker">FORTROLIG EFTERFORSKNING</p>
      <label htmlFor="gw-team">Holdnavn</label><input id="gw-team" name="username" autoComplete="username" required maxLength={120} value={name} onChange={e => setName(e.target.value)} placeholder="Jeres holdnavn" />
      <label htmlFor="gw-code">Holdkode</label><input id="gw-code" name="password" type="password" autoComplete="current-password" required maxLength={128} value={code} onChange={e => setCode(e.target.value)} placeholder="Den udleverede kode" />
      <ErrorMessage>{error}</ErrorMessage><GoldButton type="submit" busy={busy}>Åbn efterforskningsmappen</GoldButton>
      <p className="gw-form-note"><LockKeyhole size={13} /> Jeres fremskridt gemmes undervejs.</p>
    </form>
  </section>;
}

function DoorPage({ session, onState }) {
  const question = session.questions.find(q => q.key === "door");
  const [word, setWord] = useState("");
  const [busy, setBusy] = useState(false);
  const [opening, setOpening] = useState(false);
  const [error, setError] = useState("");
  const request = useRef(null);
  async function submit(e) {
    e.preventDefault(); if (!question) return;
    setBusy(true); setError("");
    if (!request.current || request.current.text !== word) request.current = { text: word, id: newRequestId() };
    try {
      const result = await gameApi.answer(question.id, word, request.current.id);
      request.current = null;
      if (result.correct) {
        setOpening(true);
        await new Promise(resolve => window.setTimeout(resolve, window.matchMedia("(prefers-reduced-motion: reduce)").matches ? 50 : 1000));
        onState(result.state); navigate("/desk");
      } else { setError("Døren rører sig ikke. Prøv et andet adgangsord."); onState(result.state); }
    } catch (err) { setError(err.message); }
    finally { setBusy(false); }
  }
  return <section className="gw-door-page"><PageHeading eyebrow="FØRSTE ADGANG" title="En dør. Et enkelt ord.">Professorens arbejdsværelse er låst. Sporene viser vejen ind.</PageHeading>
    <div className={`gw-door-frame ${opening ? "gw-door-opening" : ""}`} aria-hidden="true"><div className="gw-door-light" /><div className="gw-door-leaf gw-door-left"><span /><span /></div><div className="gw-door-leaf gw-door-right"><span /><span /><i /></div><div className="gw-door-plaque">S. V. VON HOHENBERG</div></div>
    <form className="gw-paper gw-door-form" onSubmit={submit}><KeyRound size={25} className="gw-ink-icon" /><label htmlFor="gw-word">Hvad er adgangsordet?</label><div className="gw-door-input"><input id="gw-word" autoComplete="off" required maxLength={255} value={word} disabled={busy} onChange={e => setWord(e.target.value)} placeholder="Skriv ordet …" /><GoldButton busy={busy} disabled={!question} type="submit">Åbn døren</GoldButton></div>
      <ErrorMessage>{error || (!question ? "Porten er midlertidigt lukket. Kontakt en arrangør." : "")}</ErrorMessage>
      <p className="gw-form-note">Bogstavernes størrelse spiller ingen rolle.</p>
    </form>
  </section>;
}

function DeskPage({ session }) {
  const [tickets, setTickets] = useState([]);
  const [error, setError] = useState("");
  useEffect(() => { let active = true; gameApi.tickets().then(t => { if (active) setTickets(t); }).catch(e => { if (active) setError(e.message); }); return () => { active = false; }; }, []);
  const solved = session.questions.filter(q => q.key !== "door" && q.solved).length;
  return <section className="gw-desk-page"><PageHeading eyebrow="DØREN ER ÅBEN" title="Professorens skrivebord">Papirer ligger spredt på bordet. Nogen efterlod sig mere end et manuskript.</PageHeading>
    <div className="gw-desk-surface"><div className="gw-envelope-area"><div className="gw-desk-label"><Mail size={18} /><span>REJSEKORRESPONDANCE</span></div>
      <div className="gw-envelopes">{tickets.map((ticket, i) => <GameLink key={ticket.reference} to={`/tickets?ticket=${ticket.reference}`} className={`gw-envelope gw-envelope-${i % 3}`} aria-label={`Åbn kuverten fra ${ticket.team}`}><span className="gw-envelope-number">0{i + 1}</span><span className="gw-envelope-stamp"><Plane size={20} />AIR MAIL</span><span className="gw-envelope-team">{ticket.team}</span><span className="gw-mini-wax"><Landmark size={16} /></span></GameLink>)}</div>
      <ErrorMessage>{error}</ErrorMessage>{!tickets.length && !error && <p className="gw-desk-loading">Finder kuverterne …</p>}
    </div><GameLink to="/questions" className="gw-notebook-cover"><span className="gw-notebook-binding" /><span className="gw-notebook-label">EFTERFORSKNING<br /><strong>Notesbogen</strong><Feather size={45} strokeWidth={1} /><em>Hvem? Hvad? Hvor?</em></span><span className="gw-notebook-progress">{[1, 2, 3].map(n => <span className={n <= solved ? "gw-dot-solved" : ""} key={n}>{n <= solved ? <Check size={13} /> : n}</span>)}</span><span className="gw-notebook-open">Åbn notesbogen <ArrowRight size={18} /></span></GameLink></div>
    <div className="gw-desk-actions">{session.team.finishedAt && <span>Sagen er opklaret. Jeres svar er gemt.</span>}{session.team.isAdmin && <GameLink to="/admin" className="gw-admin-link"><ShieldCheck size={17} />Arrangøroversigt</GameLink>}</div>
  </section>;
}

function TicketsPage({ search }) {
  const [tickets, setTickets] = useState([]);
  const [error, setError] = useState("");
  const [selected, setSelected] = useState(null);
  const dialog = useRef(null);
  useEffect(() => {
    let active = true;
    gameApi.tickets().then(items => {
      if (!active) return;
      setTickets(items);
      setSelected(items.find(t => t.reference === new URLSearchParams(search).get("ticket")) || null);
    }).catch(e => { if (active) setError(e.message); });
    return () => { active = false; };
  }, [search]);
  useEffect(() => {
    if (selected && !dialog.current.open) dialog.current.showModal();
    else if (!selected && dialog.current.open) dialog.current.close();
  }, [selected]);
  return <section className="gw-archive-page"><GameLink to="/desk" className="gw-back"><ArrowLeft size={17} />Til skrivebordet</GameLink><PageHeading eyebrow="INSTITUTTETS REJSEARKIV" title="Seks rejser. Seks destinationer.">I kuverterne ligger deres enkeltbilletter.</PageHeading>
    <ErrorMessage>{error}</ErrorMessage><div className="gw-ticket-grid">{tickets.map((ticket, i) => <button className="gw-ticket-preview gw-paper" key={ticket.reference} onClick={() => setSelected(ticket)}><span className="gw-ticket-preview-top">REJSEDOKUMENT 0{i + 1}<Plane size={21} /></span><span className="gw-preview-route">CPH <span>→</span> {ticket.airport}</span><strong>{ticket.city}</strong><span>{ticket.team}</span><small>Se billet <ArrowRight size={15} /></small></button>)}</div>
    <dialog ref={dialog} className="gw-ticket-dialog" aria-labelledby="gw-ticket-title" onCancel={() => setSelected(null)} onClick={e => { if (e.target === e.currentTarget) setSelected(null); }}>
      {selected && <><div className="gw-dialog-toolbar"><span>ARKIVKOPI / {selected.reference}</span><div><button onClick={() => window.print()} aria-label="Udskriv billet" title="Udskriv billet"><Printer size={19} /></button><button onClick={() => setSelected(null)} aria-label="Luk billet"><X size={23} /></button></div></div>
        <article className="gw-boarding-pass"><header><Landmark size={27} /><span>INSTITUTTETS REJSEKONTOR<small>PASSAGERKVITTERING</small></span><b>ENKELTREJSE</b></header>
          <div className="gw-flight-route"><div><small>FRA</small><strong>CPH</strong><span>København</span></div><Plane size={36} strokeWidth={1} /><div><small>TIL</small><strong>{selected.airport}</strong><span>{selected.city}, {selected.country}</span></div></div>
          <h2 id="gw-ticket-title">{selected.passenger}</h2><p className="gw-flight-team">{selected.team}</p>
          <dl className="gw-flight-details"><div><dt>AFREJSEDATO</dt><dd>{flightDate(selected.date)}</dd></div><div><dt>AFGANG · LOKAL TID</dt><dd>{selected.departure}</dd></div><div><dt>ANKOMST · LOKAL TID</dt><dd>{selected.arrival}</dd></div><div><dt>SÆDE</dt><dd>{selected.seat}</dd></div><div><dt>REJSERUTE</dt><dd>{selected.via ? `Via ${selected.via}` : "Direkte"}</dd></div><div><dt>BOOKINGREFERENCE</dt><dd>{selected.reference}</dd></div></dl>
          <footer><div className="gw-barcode" aria-hidden="true" /><span>CPH → {selected.airport}<br />{selected.reference} · 2026</span></footer>
        </article></>}
    </dialog>
  </section>;
}

function QuestionsPage({ session, onState, refresh }) {
  const questions = session.questions.filter(q => q.key !== "door");
  const [drafts, setDrafts] = useState({});
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [feedback, setFeedback] = useState(null);
  const [busy, setBusy] = useState(false);
  const requests = useRef(new Map());
  const complete = questions.length > 0 && questions.every(q => q.solved);
  async function submit(e) {
    e.preventDefault(); setError(""); setMessage("");
    const pending = questions.filter(q => !q.solved && (drafts[q.id] ?? q.lastAnswer ?? "").trim());
    if (!pending.length) { setError("Udfyld mindst ét af de åbne felter."); return; }
    setBusy(true);
    let wrongCount = 0;
    let latestState = session;
    try {
      let allCorrect = true;
      for (const q of pending) {
        const answer = drafts[q.id] ?? q.lastAnswer ?? "";
        let entry = requests.current.get(q.id);
        if (!entry || entry.answer !== answer) { entry = { answer, id: newRequestId() }; requests.current.set(q.id, entry); }
        const result = await gameApi.answer(q.id, answer, entry.id);
        requests.current.delete(q.id);
        onState(result.state);
        latestState = result.state;
        if (!result.correct) wrongCount += 1;
        allCorrect = allCorrect && result.correct;
      }
      setMessage(allCorrect ? "Jeres konklusioner er gemt." : "Svarene er gemt. Undersøg sporene igen ved de markerede felter.");
      const finalQuestions = latestState.questions.filter(q => q.key !== "door");
      setFeedback({ wrongCount, complete: finalQuestions.length > 0 && finalQuestions.every(q => q.solved) });
    } catch (err) { setError(err.message); refresh(); }
    finally { setBusy(false); }
  }
  return <section className="gw-questions-page"><GameLink to="/desk" className="gw-back"><ArrowLeft size={17} />Til skrivebordet</GameLink>
    <form className="gw-paper gw-question-paper" onSubmit={submit}><header className="gw-notes-heading"><span>EFTERFORSKNINGSNOTER · SAG 2026</span><Feather size={30} strokeWidth={1} /></header><h1>Jeres konklusion</h1><p className="gw-notes-intro">Tre svar afslutter efterforskningen.<br />I kan besvare ét eller flere felter ad gangen.</p>
      <div className="gw-question-list">{questions.map((q, i) => <div key={q.id} className={`gw-question-row ${q.solved ? "gw-question-solved" : ""}`}><span className="gw-question-number">0{i + 1}</span><div className="gw-question-field"><label htmlFor={`gw-answer-${q.id}`}>{q.text}</label><div className="gw-answer-input"><input id={`gw-answer-${q.id}`} autoComplete="off" maxLength={255} disabled={q.solved || busy} value={q.solved ? q.lastAnswer || "" : drafts[q.id] ?? q.lastAnswer ?? ""} onChange={e => setDrafts(old => ({ ...old, [q.id]: e.target.value }))} placeholder={q.key === "perpetrator" ? "Hvem står bag?" : q.key === "object" ? "Hvilken genstand?" : "Hvor skete det?"} />{q.solved ? <CheckCircle2 className="gw-status-correct" aria-label="Korrekt svar" /> : q.lastCorrect === false ? <XCircle className="gw-status-wrong" aria-label="Forkert svar" /> : <span className="gw-answer-empty" />}</div><span className="gw-answer-caption">{q.solved ? `Korrekt · gemt ${time(q.solvedAt)}` : q.lastCorrect === false ? "Ikke korrekt endnu. I kan prøve igen." : "Afventer jeres svar"}</span></div></div>)}</div>
      <div aria-live="polite">{complete ? <div className="gw-case-closed"><CheckCircle2 size={29} /><div><strong>Sagen er opklaret.</strong><p>Alle tre svar er korrekte. Jeres afslutning er registreret {time(session.team.finishedAt)}.</p></div></div> : <><ErrorMessage>{error}</ErrorMessage>{message && <p className="gw-save-message">{message}</p>}<GoldButton type="submit" busy={busy} disabled={!questions.length}>Besvar spørgsmålene</GoldButton></>}</div>
      <footer className="gw-notes-footer"><span>{session.team.name}</span><span>{questions.filter(q => q.solved).length} / {questions.length} BEKRÆFTET</span></footer>
    </form>
    {feedback && <AnswerFeedback {...feedback} onDismiss={() => setFeedback(null)} />}
  </section>;
}

function AdminPage() {
  const [data, setData] = useState(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(null);
  const rankedTeams = useMemo(() => {
    if (!data) return [];
    const scored = data.teams.map(team => ({
      team,
      wrongAnswers: team.answers.filter(answer => !answer.isCorrect).length,
      attemptedEveryQuestion: data.questions.every(question =>
        team.questions.some(progress => progress.id === question.id && progress.attempts > 0)
      )
    }));
    const compareFinish = (a, b) => {
      if (!a.team.finishedAt && !b.team.finishedAt) return 0;
      if (!a.team.finishedAt) return 1;
      if (!b.team.finishedAt) return -1;
      return Date.parse(a.team.finishedAt) - Date.parse(b.team.finishedAt);
    };
    const compareScore = (a, b) => a.wrongAnswers - b.wrongAnswers
      || a.team.helpCount - b.team.helpCount
      || compareFinish(a, b);
    const qualified = scored.filter(entry => entry.attemptedEveryQuestion);
    const lastPlace = qualified.length + 1;
    const compareTeams = (a, b) => compareScore(a, b) || a.team.name.localeCompare(b.team.name, "da");
    qualified.sort(compareTeams);
    let lastRank = 0;
    const rankedQualified = qualified.map((entry, index) => {
      const previous = qualified[index - 1];
      const tied = previous && entry.wrongAnswers === previous.wrongAnswers
        && entry.team.helpCount === previous.team.helpCount
        && compareFinish(entry, previous) === 0;
      if (!tied) lastRank = index + 1;
      return { ...entry, rank: lastRank };
    });
    const unqualified = scored.filter(entry => !entry.attemptedEveryQuestion)
      .sort((a, b) => a.team.name.localeCompare(b.team.name, "da"))
      .map(entry => ({ ...entry, rank: lastPlace }));
    return [...rankedQualified, ...unqualified];
  }, [data]);
  const load = useCallback(async () => { try { setData(await gameApi.admin()); setError(""); } catch (e) { setError(e.message); } }, []);
  useEffect(() => { load(); const interval = window.setInterval(load, 10000); return () => window.clearInterval(interval); }, [load]);
  async function help(id, delta) {
    setBusy(id);
    try { await gameApi.help(id, delta); await load(); } catch (e) { setError(e.message); }
    finally { setBusy(null); }
  }
  return <section className="gw-admin-page"><GameLink to="/desk" className="gw-back"><ArrowLeft size={17} />Til skrivebordet</GameLink><PageHeading eyebrow="KUN FOR ARRANGØRER" title="Overblik over efterforskningen">Holdenes svar, forsøg og sluttider. Opdateres automatisk hvert 10. sekund.</PageHeading><ErrorMessage>{error}</ErrorMessage>
    {data && <><div className="gw-admin-summary"><div><strong>{data.teams.length}</strong><span>HOLD</span></div><div><strong>{data.teams.filter(t => t.doorUnlockedAt).length}</strong><span>GENNEM DØREN</span></div><div><strong>{data.teams.filter(t => t.finishedAt).length}</strong><span>FÆRDIGE</span></div><button className="gw-outline-button" onClick={load}><RefreshCw size={16} />Opdatér</button></div>
      <div className="gw-admin-facit">{data.questions.map(q => <span key={q.id}><b>{q.text}:</b> {q.correctAnswer}</span>)}</div>
      <div className="gw-admin-table-wrap"><table className="gw-admin-table"><thead><tr><th>Hold / kode</th><th>Samlet forkerte svar</th><th>Placering</th>{data.questions.map(q => <th key={q.id}>{q.text}</th>)}<th>Hjælp</th><th>Færdig</th></tr></thead><tbody>{rankedTeams.map(({ team, wrongAnswers, rank }) => <React.Fragment key={team.id}><tr><th>{team.name}<small>{team.code}</small></th><td className="gw-admin-score">{wrongAnswers}</td><td className="gw-admin-rank">{rank}</td>{team.questions.map(q => <td key={q.id}><span className={q.solved ? "gw-admin-solved" : "gw-admin-pending"}>{q.solved ? <CheckCircle2 size={16} /> : q.attempts ? <XCircle size={16} /> : <span>—</span>} {q.attempts} gæt</span><small>{q.solved ? time(q.solvedAt) : "Ikke løst"}</small></td>)}<td><div className="gw-help-controls"><button disabled={busy === team.id || !team.helpCount} onClick={() => help(team.id, -1)} aria-label={`Fjern én hjælp fra ${team.name}`}><Minus size={14} /></button><b>{team.helpCount}</b><button disabled={busy === team.id} onClick={() => help(team.id, 1)} aria-label={`Tilføj én hjælp til ${team.name}`}><Plus size={14} /></button></div></td><td>{time(team.finishedAt)}</td></tr><tr className="gw-log-row"><td colSpan={data.questions.length + 5}><details><summary>Se indsendte svar ({team.answers.length}) · Første login: {time(team.firstLoginAt)}</summary>{team.answers.length ? <ol>{team.answers.map(a => <li key={a.id}><time>{time(a.submittedAt)}</time><b>{data.questions.find(q => q.id === a.questionId)?.text}</b><span>{a.submittedAnswer}</span>{a.isCorrect ? <Check size={16} className="gw-status-correct" /> : <X size={16} className="gw-status-wrong" />}</li>)}</ol> : <p>Ingen indsendte svar endnu.</p>}</details></td></tr></React.Fragment>)}</tbody></table></div>
    </>}
  </section>;
}
