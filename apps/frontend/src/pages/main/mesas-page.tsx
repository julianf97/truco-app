import { Filter, Plus, Search, Shuffle, X } from 'lucide-react';
import { useMemo, useState } from 'react';
import type { TableMode, TableStatus } from '../../data/mock-tables.js';
import { mockTables } from '../../data/mock-tables.js';
import TableCard from '../../components/main/table-card.js';

type ModalKind = 'create' | 'code' | null;
const modes: ('Todas' | TableMode)[] = ['Todas', '1 vs. 1', '2 vs. 2', '3 vs. 3'];

function Modal({ kind, onClose }: { kind: Exclude<ModalKind, null>; onClose: () => void }) {
  const [complete, setComplete] = useState(false);
  const title = kind === 'create' ? 'Crear una mesa' : 'Ingresar con código';
  return <div className="fixed inset-0 z-50 grid place-items-center bg-[#032c23]/50 p-4" role="dialog" aria-modal="true" aria-label={title}>
    <section className="w-full max-w-md rounded-2xl bg-[#f7f4ee] p-6 shadow-2xl"><div className="flex items-center justify-between"><h2 className="text-xl font-bold text-[#032c23] [font-family:'Libre_Baskerville',Georgia,serif]">{title}</h2><button className="rounded-lg p-1 text-[#4d5852] hover:bg-black/5" type="button" onClick={onClose}><X /></button></div>
      {complete ? <p className="py-8 text-center text-[#075344]">Listo, la acción fue simulada correctamente.</p> : kind === 'create' ? <div className="mt-5 grid gap-3"><label className="grid gap-1 text-sm font-semibold text-[#303834]">Modalidad<select className="h-11 rounded-lg border border-[#d8d5cc] bg-white px-3 font-normal"><option>2 vs. 2</option><option>1 vs. 1</option><option>3 vs. 3</option></select></label><label className="grid gap-1 text-sm font-semibold text-[#303834]">Puntos<select className="h-11 rounded-lg border border-[#d8d5cc] bg-white px-3 font-normal"><option>15 puntos</option><option>30 puntos</option></select></label></div> : <label className="mt-5 grid gap-1 text-sm font-semibold text-[#303834]">Código de mesa<input className="h-11 rounded-lg border border-[#d8d5cc] bg-white px-3 font-normal uppercase" placeholder="Ej. MATE-24" maxLength={12} /></label>}
      {!complete && <button className="mt-6 h-11 w-full rounded-lg bg-[#075344] font-bold text-white hover:bg-[#096b56]" type="button" onClick={() => setComplete(true)}>{kind === 'create' ? 'Crear mesa' : 'Ingresar a la mesa'}</button>}
    </section>
  </div>;
}

export default function MesasPage() {
  const [status, setStatus] = useState<TableStatus>('available');
  const [mode, setMode] = useState<'Todas' | TableMode>('Todas');
  const [query, setQuery] = useState('');
  const [points, setPoints] = useState<'Todas' | '15' | '30'>('Todas');
  const [turn, setTurn] = useState<'Todas' | '15' | '20' | '30'>('Todas');
  const [flor, setFlor] = useState<'Todas' | 'Con flor' | 'Sin flor'>('Todas');
  const [advanced, setAdvanced] = useState(false);
  const [modal, setModal] = useState<ModalKind>(null);
  const [joined, setJoined] = useState<string | null>(null);
  const [matching, setMatching] = useState(false);
  const results = useMemo(() => mockTables.filter((table) => {
    const q = query.toLowerCase();
    return table.status === status && (mode === 'Todas' || table.mode === mode) && (points === 'Todas' || String(table.points) === points) && (turn === 'Todas' || String(table.turnSeconds) === turn) && (flor === 'Todas' || (flor === 'Con flor') === table.flor) && (!q || table.host.username.toLowerCase().includes(q) || table.players.some((player) => player.username.toLowerCase().includes(q)));
  }), [flor, mode, points, query, status, turn]);
  const playNow = () => { setMatching(true); window.setTimeout(() => { const available = mockTables.find((table) => table.status === 'available' && table.players.length < table.capacity); setJoined(available?.id ?? null); setMatching(false); }, 900); };
  return <main className="mx-auto w-full max-w-[1440px] px-4 pb-28 pt-7 md:px-7 md:pb-10 md:pt-9 lg:px-10">
    <div className="flex flex-col gap-5 border-b border-[#dcd7cd] pb-6 lg:flex-row lg:items-end lg:justify-between"><div><h1 className="text-[34px] leading-none font-bold tracking-tight text-[#032c23] [font-family:'Libre_Baskerville',Georgia,serif] md:text-[46px]">Mesas de juego</h1><p className="mt-3 flex items-center gap-2 text-sm font-medium text-[#59645e]"><span className="size-2.5 rounded-full bg-[#26aa63] shadow-[0_0_0_3px_rgba(38,170,99,.13)]" />24 jugadores conectados</p></div><div className="grid grid-cols-2 gap-2 sm:flex"><button className="order-first col-span-2 inline-flex h-11 items-center justify-center gap-2 rounded-xl bg-linear-to-b from-[#00513f] to-[#003b2d] px-5 text-sm font-bold text-white shadow-sm hover:brightness-110 sm:order-none" onClick={playNow} type="button"><Shuffle className="size-4" />{matching ? 'Buscando mesa...' : 'Jugar ahora'}</button><button className="inline-flex h-11 items-center justify-center gap-2 rounded-xl border border-[#0a604d] bg-[#f7f4ee] px-4 text-sm font-bold text-[#075344] hover:bg-[#eaf0ec]" onClick={() => setModal('create')} type="button"><Plus className="size-4" />Crear mesa</button><button className="inline-flex h-11 items-center justify-center rounded-xl border border-[#cfcac0] bg-[#fffdfa] px-4 text-sm font-bold text-[#3e4b45] hover:bg-white" onClick={() => setModal('code')} type="button">Ingresar con código</button></div></div>
    <section className="mt-5"><div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between"><div className="flex rounded-xl border border-[#d8d4ca] bg-[#efece5] p-1"><button onClick={() => setStatus('available')} className={`h-9 flex-1 rounded-lg px-5 text-sm font-bold ${status === 'available' ? 'bg-[#075344] text-white shadow-sm' : 'text-[#56605b]'}`} type="button">Disponibles</button><button onClick={() => setStatus('playing')} className={`h-9 flex-1 rounded-lg px-5 text-sm font-bold ${status === 'playing' ? 'bg-[#075344] text-white shadow-sm' : 'text-[#56605b]'}`} type="button">En juego</button></div><div className="flex gap-2"><label className="relative flex-1 lg:w-72"><Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-[#7d857e]" /><input value={query} onChange={(event) => setQuery(event.target.value)} className="h-10 w-full rounded-xl border border-[#d4d1c8] bg-[#fffdfa] pl-9 pr-3 text-sm outline-none focus:border-[#075344]" placeholder="Buscar mesa o jugador" /></label><button type="button" onClick={() => setAdvanced((value) => !value)} className={`inline-flex h-10 items-center gap-2 rounded-xl border px-3 text-sm font-bold ${advanced ? 'border-[#075344] bg-[#e7f0ea] text-[#075344]' : 'border-[#d4d1c8] bg-[#fffdfa] text-[#4b5550]'}`}><Filter className="size-4" /><span className="hidden sm:inline">Filtros</span></button></div></div>
      <div className="mt-4 flex flex-wrap gap-2">{modes.map((item) => <button key={item} type="button" onClick={() => setMode(item)} className={`h-8 rounded-full border px-3 text-xs font-bold ${mode === item ? 'border-[#075344] bg-[#075344] text-white' : 'border-[#d9d4ca] bg-[#fffdfa] text-[#54605a]'}`}>{item}</button>)}</div>
      {advanced && <div className="mt-3 flex flex-wrap gap-2 rounded-xl border border-[#ddd8cd] bg-[#edeae2] p-3 text-sm"><select value={points} onChange={(event) => setPoints(event.target.value as typeof points)} className="h-9 rounded-lg border border-[#d5d0c6] bg-white px-2"><option value="Todas">Todos los puntos</option><option value="15">15 puntos</option><option value="30">30 puntos</option></select><select value={turn} onChange={(event) => setTurn(event.target.value as typeof turn)} className="h-9 rounded-lg border border-[#d5d0c6] bg-white px-2"><option value="Todas">Todo el tiempo</option><option value="15">15 segundos</option><option value="20">20 segundos</option><option value="30">30 segundos</option></select><select value={flor} onChange={(event) => setFlor(event.target.value as typeof flor)} className="h-9 rounded-lg border border-[#d5d0c6] bg-white px-2"><option>Todas</option><option>Con flor</option><option>Sin flor</option></select></div>}
    </section>
    <section className="mt-5 grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3" aria-live="polite">{results.map((table) => <TableCard key={table.id} table={table} joined={joined === table.id} onJoin={(selected) => setJoined(selected.id)} />)}{results.length === 0 && <p className="col-span-full rounded-xl border border-dashed border-[#cec9bd] p-12 text-center text-[#66706a]">No encontramos mesas con esos filtros.</p>}</section>
    {modal && <Modal kind={modal} onClose={() => setModal(null)} />}
  </main>;
}

