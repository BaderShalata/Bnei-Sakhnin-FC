"use client";
import MatchNewsButton from "@/custom_components/admin/MatchNewsButton";
import {useEffect, useRef, useState, type FormEvent} from "react";
import Link from "next/link";
import {CalendarDays, Search, Ticket, Pencil, ArrowUpRight, X, RefreshCw} from "lucide-react";
import {useTranslation} from "@/app/i18n/client_translation";
import {fetchUtil} from "@/custom_utils/fetchUtils/fetchUtil.client";
import type {ServerSuccessModel} from "@nextjs-shared/shared";
import useAdminPanelBreadCrumbStore from "@/store/adminPanelBreadCrumbStore";
import {adminMatchWords, matchStatuses, matchLocalInput, matchLocalToUtc, type MatchListData, type AdminMatchRow, type MatchTab, type AdminMatchStatus} from "@/custom_utils/adminMatches";
import {normalizeTicketUrl} from "@/custom_utils/matchTickets";
import "./matches.css";

type Draft = {kickoff: string; stadiumId: string; status: AdminMatchStatus; homeScore: string; awayScore: string; ticketUrl: string; resetManual: boolean};

export default function MatchesManagement() {
    const {currentLng} = useTranslation();
    const w = adminMatchWords(currentLng);
    const {setBreadcrumb} = useAdminPanelBreadCrumbStore();
    const [tab, setTab] = useState<MatchTab>("upcoming");
    const [search, setSearch] = useState("");
    const [q, setQ] = useState("");
    const [season, setSeason] = useState("");
    const [status, setStatus] = useState("");
    const [page, setPage] = useState(1);
    const [reload, setReload] = useState(0);
    const [data, setData] = useState<MatchListData | null>(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");
    const [notice, setNotice] = useState("");
    const [selected, setSelected] = useState<AdminMatchRow | null>(null);
    const [draft, setDraft] = useState<Draft | null>(null);
    const [creating, setCreating] = useState(false);
    const [createError, setCreateError] = useState("");
    const [createStatus, setCreateStatus] = useState<"SCHEDULED" | "FINISHED">("SCHEDULED");
    const [showCreate, setShowCreate] = useState(false);
    const [saving, setSaving] = useState(false);
    const [saveError, setSaveError] = useState("");
    const dialogRef = useRef<HTMLDialogElement>(null);
    const opener = useRef<HTMLButtonElement | null>(null);
    const locale = currentLng === "heb" ? "he-IL" : currentLng === "eng" ? "en-GB" : "ar";
    const formatter = new Intl.DateTimeFormat(locale, {timeZone: "Asia/Jerusalem", day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit", hour12: false});
    useEffect(() => {setBreadcrumb([{key: "matches", href: "/admin-panel/matches", selected: true}]);}, [setBreadcrumb]);
    useEffect(() => { const timer = setTimeout(() => {setQ(search.trim()); setPage(1);}, 300); return () => clearTimeout(timer); }, [search]);
    useEffect(() => {
        let active = true;
        setLoading(true); setError("");
        const params = new URLSearchParams({tab, q, status, page: String(page)});
        if (season) params.set("season", season);
        fetchUtil<ServerSuccessModel<MatchListData>>({path: `/api/admin/matches/manage?${params}`, method: "GET"})
            .then(res => {if (active) {if (!res.success?.data) throw new Error("failed"); setData(res.success.data);}})
            .catch(() => {if (active) setError(w.error);})
            .finally(() => {if (active) setLoading(false);});
        return () => {active = false;};
    }, [tab, q, season, status, page, reload, currentLng, w.error]);
    useEffect(() => {
        if (!selected) return;
        const dialog = dialogRef.current;
        if (dialog && !dialog.open) dialog.showModal();
        const previous = document.body.style.overflow;
        document.body.style.overflow = "hidden";
        return () => {document.body.style.overflow = previous;};
    }, [selected]);
    function closeEditor() {if (saving) return; dialogRef.current?.close(); setSelected(null); setDraft(null); opener.current?.focus();}
    function edit(row: AdminMatchRow, button: HTMLButtonElement) {
        opener.current = button; setSelected(row); setSaveError("");
        setDraft({kickoff: matchLocalInput(row.dateUtc), stadiumId: row.stadiumId ?? "", status: row.status,
            homeScore: row.homeScore === null ? "" : String(row.homeScore), awayScore: row.awayScore === null ? "" : String(row.awayScore), ticketUrl: row.ticketUrl ?? "", resetManual: false});
    }
    async function save(event: FormEvent) {
        event.preventDefault();
        if (!selected || !draft || saving) return;
        setSaveError("");
        if (!draft.resetManual) {
            try { matchLocalToUtc(draft.kickoff); } catch {setSaveError(w.invalidDate); return;}
            try {normalizeTicketUrl(draft.ticketUrl);} catch {setSaveError(w.invalid); return;}
        }
        setSaving(true);
        try {
            const res = await fetchUtil<ServerSuccessModel<{id: string}>, Record<string, unknown>>({path: "/api/admin/matches/manage", method: "POST", body: {
                id: selected.id, version: selected.version, ...draft, stadiumId: draft.stadiumId || null,
                homeScore: draft.homeScore === "" ? null : Number(draft.homeScore), awayScore: draft.awayScore === "" ? null : Number(draft.awayScore),
            }});
            if (!res.success?.data) {
                const message = (res as unknown as {error?: {message?: string}}).error?.message;
                setSaveError(typeof message === "string" ? message : w.error); return;
            }
            dialogRef.current?.close(); setSelected(null); setDraft(null); setNotice(w.saved); setReload(n => n + 1); opener.current?.focus();
        } catch {setSaveError(w.error);} finally {setSaving(false);}
    }
    const createWords = currentLng === "heb"
        ? {title: "הוספת משחק", league: "מפעל", opponent: "יריבה", venue: "בית / חוץ", home: "בית", away: "חוץ", homeScore: "שערי בית", awayScore: "שערי חוץ"}
        : currentLng === "eng"
        ? {title: "Add match", league: "Competition", opponent: "Opponent", venue: "Home / away", home: "Home", away: "Away", homeScore: "Home score", awayScore: "Away score"}
        : {title: "إضافة مباراة", league: "البطولة", opponent: "الفريق الخصم", venue: "داخل أو خارج الأرض", home: "على أرض سخنين", away: "على أرض الخصم", homeScore: "أهداف المضيف", awayScore: "أهداف الضيف"};

    async function createMatch(event: FormEvent<HTMLFormElement>) {
        event.preventDefault();
        if (creating || !data) return;
        const form = event.currentTarget;
        const values = new FormData(form);
        const kickoff = String(values.get("kickoff") || "");
        try { matchLocalToUtc(kickoff); } catch { setCreateError(w.invalidDate); return; }
        setCreating(true);
        setCreateError("");
        try {
            const res = await fetchUtil<ServerSuccessModel<{id: string}>, Record<string, unknown>>({
                path: "/api/admin/matches/manage",
                method: "POST",
                body: {
                    create: true,
                    leagueId: values.get("leagueId"),
                    opponentId: values.get("opponentId"),
                    venue: values.get("venue"),
                    season: values.get("season"),
                    kickoff,
                    stadiumId: values.get("stadiumId") || null,
                    status: createStatus,
                    homeScore: createStatus === "FINISHED" ? Number(values.get("homeScore")) : null,
                    awayScore: createStatus === "FINISHED" ? Number(values.get("awayScore")) : null,
                },
            });
            if (!res.success?.data) {
                const message = (res as unknown as {error?: {message?: string}}).error?.message;
                setCreateError(message || w.error);
                return;
            }
            form.reset();
            setShowCreate(false);
            setTab("all");
            setSeason(String(values.get("season")));
            setSearch("");
            setQ("");
            setStatus("");
            setPage(1);
            setCreateStatus("SCHEDULED");
            setNotice(w.saved);
            setReload(n => n + 1);
        } catch { setCreateError(w.error); }
        finally { setCreating(false); }
    }

    function clear() {setSearch(""); setQ(""); setStatus(""); setPage(1);}

    return <section className="am-page" dir={currentLng === "eng" ? "ltr" : "rtl"}>
        <header className="am-header">
            <div><span className="am-kicker">SAKHNIN FC / MATCH CENTRE</span><h1>{w.title}</h1><p>{w.sub}</p></div>
            <div className="am-header-actions">
                {data?.manualLeagues.length && data.favoriteTeamId ? (
                    <button type="button" className="am-primary" aria-expanded={showCreate}
                        aria-controls="am-create-match" onClick={() => setShowCreate(open => !open)}>
                        {createWords.title}
                    </button>
                ) : null}
                <button type="button" className="am-icon-button" aria-label={w.retry}
                    onClick={() => setReload(n => n + 1)} disabled={loading}><RefreshCw size={19}/></button>
            </div>
        </header>
        {data?.manualLeagues.length && data.favoriteTeamId ? (
            <section id="am-create-match" className="am-create-match" aria-label={createWords.title} hidden={!showCreate}>
            <form onSubmit={createMatch}>
                <fieldset className="am-filters" disabled={creating}>
                    <label><span>{createWords.league}</span><select name="leagueId" required>{data.manualLeagues.map(item => <option key={item.id} value={item.id}>{item.name}</option>)}</select></label>
                    <label><span>{createWords.opponent}</span><select name="opponentId" required defaultValue=""><option value="">—</option>{data.teams.filter(item => item.id !== data.favoriteTeamId).map(item => <option key={item.id} value={item.id}>{item.name}</option>)}</select></label>
                    <label><span>{createWords.venue}</span><select name="venue"><option value="home">{createWords.home}</option><option value="away">{createWords.away}</option></select></label>
                    <label><span>{w.season}</span><select name="season" required defaultValue={data.season}>{data.seasons.map(item => <option key={item}>{item}</option>)}</select></label>
                    <label><span>{w.date}</span><input name="kickoff" type="datetime-local" required /></label>
                    <label><span>{w.stadium}</span><select name="stadiumId"><option value="">—</option>{data.stadiums.map(item => <option key={item.id} value={item.id}>{item.name}</option>)}</select></label>
                    <label><span>{w.status}</span><select value={createStatus} onChange={event => setCreateStatus(event.target.value === "FINISHED" ? "FINISHED" : "SCHEDULED")}><option value="SCHEDULED">{w.SCHEDULED}</option><option value="FINISHED">{w.FINISHED}</option></select></label>
                    {createStatus === "FINISHED" && <>
                        <label><span>{createWords.homeScore}</span><input name="homeScore" type="number" min="0" step="1" required /></label>
                        <label><span>{createWords.awayScore}</span><input name="awayScore" type="number" min="0" step="1" required /></label>
                    </>}
                    <button className="am-primary" type="submit">{w.save}</button>
                </fieldset>
                {createError && <p role="alert">{createError}</p>}
            </form>
            </section>
        ) : null}
        {notice && <p className="am-success" role="status">{notice}</p>}
        <div className="am-tabs" aria-label={w.title}>{(["upcoming", "past", "all"] as MatchTab[]).map(key => <button key={key} type="button" aria-pressed={tab === key} onClick={() => {setTab(key); setPage(1); setNotice("");}}><span>{w[key]}</span><b>{data?.counts[key] ?? "—"}</b></button>)}</div>
        <div className="am-filters"><label className="am-search"><span>{w.search}</span><div><Search size={18} aria-hidden="true"/><input value={search} onChange={e => setSearch(e.target.value)} placeholder={w.search}/></div></label>
            <label><span>{w.season}</span><select value={season || data?.season || ""} onChange={e => {setSeason(e.target.value); setPage(1);}}>{(data?.seasons ?? [""]).map(s => <option key={s} value={s}>{s || "—"}</option>)}</select></label>
            <label><span>{w.status}</span><select value={status} onChange={e => {setStatus(e.target.value); setPage(1);}}><option value="">{w.anyStatus}</option>{matchStatuses.map(s => <option key={s} value={s}>{w[s]}</option>)}</select></label>
            {(search || status) && <button className="am-clear" onClick={clear}>{w.clear}</button>}
        </div>
        <div className="am-content" aria-busy={loading}>
            {loading ? <div className="am-empty" role="status"><CalendarDays size={28}/><p>{w.loading}</p></div> : error ? <div className="am-empty"><p role="alert">{error}</p><button className="am-primary" onClick={() => setReload(n => n + 1)}>{w.retry}</button></div> : !data?.rows.length ? <div className="am-empty"><CalendarDays size={30}/><p>{w.empty}</p>{(q || status) && <button className="am-secondary" onClick={clear}>{w.clear}</button>}</div> : <>
                <div className="am-list-head"><span>{w.match}</span><span>{w.date} / {w.stadium}</span><span>{w.status}</span><span>{w.tickets}</span><span/></div>
                <ul className="am-list">{data.rows.map(row => <li key={row.id} className="am-row">
                    <div className="am-match"><small>{row.league} <bdi>#{row.externalId}</bdi></small><strong>{row.home}<span className="am-versus">×</span>{row.away}</strong>{["FINISHED", "LIVE"].includes(row.status) && <span className="am-score" aria-label={`${row.home}: ${row.homeScore ?? "—"}، ${row.away}: ${row.awayScore ?? "—"}`}><b>{row.homeScore ?? "—"}</b><span>:</span><b>{row.awayScore ?? "—"}</b></span>}{row.manual && <span className="am-manual">{w.manual}</span>}</div>
                    <div className="am-date"><time dateTime={row.dateUtc ?? undefined}>{row.dateUtc ? formatter.format(new Date(row.dateUtc)) : w.unknownDate}</time><span>{row.stadium || w.unknownStadium}</span></div>
                    <span className={`am-badge am-status-${row.status.toLowerCase()}`}>{w[row.status]}</span>
                    <div className="am-ticket">{row.ticketUrl ? <a href={row.ticketUrl} target="_blank" rel="noopener noreferrer"><Ticket size={15}/>{w.available}<ArrowUpRight size={13}/></a> : <span>{w.unavailable}</span>}</div>
                    <div className="am-actions"><MatchNewsButton matchId={row.id} status={row.status} lng={currentLng}/>{row.status === "FINISHED" && <Link className="am-view" href={`/${currentLng}/admin-panel/match-photos?matchId=${row.id}`}>{currentLng === "heb" ? "תמונות וסרטון המשחק" : currentLng === "eng" ? "Match photos and video" : "صور وفيديو المباراة"}</Link>}<button className="am-edit" onClick={e => edit(row, e.currentTarget)} aria-label={`${w.edit}: ${row.home} × ${row.away}`}><Pencil size={14}/>{w.edit}</button><Link className="am-view" href={`/${currentLng}/matches/${row.externalId}`} target="_blank" rel="noopener noreferrer">{w.view}<ArrowUpRight size={13}/></Link></div>
                </li>)}</ul>
                <footer className="am-pagination"><span>{data.total} {w.result}</span><nav aria-label={w.page}><button disabled={data.page <= 1} onClick={() => setPage(data.page - 1)}>{w.previous}</button><span dir="ltr">{data.page} / {data.totalPages}</span><button disabled={data.page >= data.totalPages} onClick={() => setPage(data.page + 1)}>{w.next}</button></nav></footer>
            </>}
        </div>
        {selected && draft && <dialog ref={dialogRef} className="am-dialog" aria-labelledby="am-dialog-title" onCancel={e => {e.preventDefault(); closeEditor();}}>
            <form onSubmit={save}>
                <header><div><h2 id="am-dialog-title">{w.editTitle}</h2><p>{selected.home} × {selected.away}</p></div><button type="button" className="am-icon-button" onClick={closeEditor} disabled={saving} aria-label={w.close}><X size={20}/></button></header>
                {saveError && <p className="am-error" role="alert">{saveError}</p>}
                <div className="am-dialog-body"><p className="am-hint">{w.manualHint}</p>
                    <fieldset disabled={saving || draft.resetManual} className="am-form-grid">
                        <label className="am-wide"><span>{w.timezone}</span><input autoFocus type="datetime-local" value={draft.kickoff} onChange={e => setDraft({...draft, kickoff: e.target.value})}/></label>
                        <label><span>{w.stadium}</span><select value={draft.stadiumId} onChange={e => setDraft({...draft, stadiumId: e.target.value})}><option value="">{w.unknownStadium}</option>{data?.stadiums.map(s => <option key={s.id} value={s.id}>{s.name}</option>)}</select></label>
                        <label><span>{w.status}</span><select value={draft.status} onChange={e => setDraft({...draft, status: e.target.value as AdminMatchStatus})}>{matchStatuses.map(s => <option key={s} value={s}>{w[s]}</option>)}</select></label>
                        <label><span>{w.homeScore} · {selected.home}</span><input type="number" min="0" max="99" step="1" value={draft.homeScore} onChange={e => setDraft({...draft, homeScore: e.target.value})}/></label>
                        <label><span>{w.awayScore} · {selected.away}</span><input type="number" min="0" max="99" step="1" value={draft.awayScore} onChange={e => setDraft({...draft, awayScore: e.target.value})}/></label>
                        <label className="am-wide"><span>{w.ticketUrl}</span><input type="url" dir="ltr" maxLength={2048} placeholder="https://…" value={draft.ticketUrl} onChange={e => setDraft({...draft, ticketUrl: e.target.value})}/><small>{w.ticketHint}</small></label>
                    </fieldset>
                    {selected.manual && <label className="am-reset"><input type="checkbox" checked={draft.resetManual} disabled={saving} onChange={e => setDraft({...draft, resetManual: e.target.checked})}/><span>{w.reset}<small>{w.resetHint}</small></span></label>}
                </div>
                <footer><button type="button" className="am-secondary" onClick={closeEditor} disabled={saving}>{w.cancel}</button><button type="submit" className="am-primary" disabled={saving}>{saving ? w.saving : w.save}</button></footer>
            </form>
        </dialog>}
    </section>;
}
