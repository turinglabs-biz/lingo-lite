import type { ReactNode } from 'react'
import type { SceneId } from './scenes.ts'

// The places of the trip, as flat cut-paper drawings on one 360×240 stage. The left third stays clear for Flap.
// A part with a `go-…` class moves once when the scene appears (game.css). Decoration only: the lesson's title is text.

const INK = '#0b1b4d'
const COBALT = '#2446a6'
const SKY = '#a9c8ff'
const ICE = '#f2f6ff'
const PEACH = '#ffd2b8'
const FIRE = '#f26b3a'
const RUST = '#c94b22'
const JADE = '#1e8a6b'
const LEAF = '#4cc09b'
const GLOW = '#ffe6b8'

const Box = ({ x, y, w, h, fill, r = 0 }: { x: number; y: number; w: number; h: number; fill: string; r?: number }) => <rect x={x} y={y} width={w} height={h} rx={r} fill={fill} />
const Dot = ({ x, y, r, fill }: { x: number; y: number; r: number; fill: string }) => <circle cx={x} cy={y} r={r} fill={fill} />
const Shape = ({ d, fill }: { d: string; fill: string }) => <path d={d} fill={fill} />
const Line = ({ d, stroke = INK, w = 4 }: { d: string; stroke?: string; w?: number }) => <path d={d} stroke={stroke} strokeWidth={w} fill="none" strokeLinecap="round" strokeLinejoin="round" />

const Cloud = ({ x, y, s = 1 }: { x: number; y: number; s?: number }) => (
  <g transform={`translate(${x} ${y}) scale(${s})`}><path className="go-cloud" d="M0 22a12 12 0 0 1 10-17 17 17 0 0 1 31-2 13 13 0 0 1 17 19z" fill={ICE} /></g>
)
const Tree = ({ x, y, s = 1, fill = JADE }: { x: number; y: number; s?: number; fill?: string }) => (
  <g transform={`translate(${x} ${y}) scale(${s})`}><Line d="M0 0v-34" w={6} /><Dot x={0} y={-46} r={22} fill={fill} /><Dot x={-9} y={-52} r={7} fill={LEAF} /></g>
)
const Stage = ({ sky, ground, sun, children }: { sky: string; ground: string; sun?: string; children: ReactNode }) => (
  <>
    <Box x={-120} y={-120} w={600} h={360} fill={sky} />
    {sun && <Dot x={92} y={66} r={27} fill={sun} />}
    {children}
    <Box x={-120} y={204} w={600} h={120} fill={ground} />
  </>
)

const DRAW: Record<SceneId, () => ReactNode> = {
  hanok: () => (
    <Stage sky={PEACH} ground="#e9a27e" sun={FIRE}>
      <Shape d="M-120 190 20 104l66 50 70-74 98 84 60-44 170 100v40h-604z" fill="#f4b394" />
      <Cloud x={128} y={30} s={0.8} />
      <Tree x={336} y={206} s={1.2} />
      <Box x={166} y={142} w={140} h={64} fill={ICE} />
      {[166, 208, 258, 298].map((x) => <Box key={x} x={x} y={138} w={8} h={68} fill={RUST} />)}
      <Box x={216} y={150} w={42} h={56} fill={GLOW} />
      <Line d="M237 150v56M216 168h42M216 186h42" stroke={RUST} w={3} />
      <Box x={180} y={156} w={22} h={24} fill={COBALT} /><Box x={272} y={156} w={22} h={24} fill={COBALT} />
      <Shape d="M138 142q22-6 34-38h128q12 32 34 38-10 8-22 4H160q-12 4-22-4z" fill={INK} />
      <Shape d="M168 104q-3-9-9-12 76 7 154 0-6 3-9 12z" fill={COBALT} />
      <g className="go-sway"><Line d="M154 148v8" w={3} /><Box x={146} y={156} w={16} h={22} fill={FIRE} r={6} /></g>
      <g className="go-sway"><Line d="M318 148v8" w={3} /><Box x={310} y={156} w={16} h={22} fill={FIRE} r={6} /></g>
    </Stage>
  ),
  market: () => (
    <Stage sky="#8fd6c0" ground="#3f9f83" sun={GLOW}>
      <Cloud x={132} y={22} />
      <Box x={176} y={60} w={8} h={146} fill={INK} /><Box x={322} y={60} w={8} h={146} fill={INK} />
      <Box x={170} y={152} w={166} h={54} fill={RUST} /><Box x={170} y={152} w={166} h={9} fill={FIRE} />
      {[[192, FIRE], [214, FIRE], [203, FIRE], [250, LEAF], [270, LEAF], [260, LEAF], [302, '#ff9a73'], [320, '#ff9a73']].map(([x, c], i) => <Dot key={i} x={x as number} y={i % 3 === 2 ? 128 : 142} r={11} fill={c as string} />)}
      {[0, 1, 2, 3, 4, 5].map((i) => <Shape key={i} d={`M${164 + i * 30} 58h30v30a15 15 0 0 1-30 0z`} fill={i % 2 ? ICE : COBALT} />)}
      <Box x={164} y={46} w={180} h={14} fill={INK} r={4} />
      {[200, 258, 312].map((x) => <g key={x} className="go-sway"><Box x={x - 12} y={170} w={26} h={20} fill={ICE} r={3} /><Line d={`M${x - 6} 177h14M${x - 6} 184h8`} stroke={COBALT} w={3} /></g>)}
    </Stage>
  ),
  clock: () => (
    <Stage sky={SKY} ground="#6f92dd" sun={ICE}>
      <Cloud x={120} y={40} s={0.8} /><Cloud x={300} y={24} s={0.9} />
      <Shape d="M126 204v-52h40v-20h36v72zM280 204v-88h34v30h60v58z" fill="#7ea4ee" />
      <Box x={212} y={60} w={62} h={146} fill={COBALT} />
      <Shape d="M204 62 243 22l39 40z" fill={FIRE} />
      <Dot x={243} y={96} r={25} fill={ICE} />
      <Line d="M243 96V81" w={5} /><g className="go-hand"><Line d="M243 96h12" stroke={FIRE} w={5} /></g>
      <Shape d="M228 206v-34a15 15 0 0 1 30 0v34z" fill={INK} />
      <Box x={204} y={134} w={78} h={8} fill={INK} r={3} />
      <Tree x={186} y={206} s={0.8} /><Tree x={318} y={206} />
    </Stage>
  ),
  cafe: () => (
    <Stage sky="#ffc3a3" ground="#b9502f">
      <Box x={150} y={40} w={190} h={166} fill={INK} r={6} />
      <Box x={162} y={92} w={104} h={84} fill={GLOW} /><Box x={278} y={92} w={48} h={114} fill={COBALT} />
      <Box x={286} y={102} w={32} h={46} fill={SKY} /><Dot x={318} y={162} r={3.5} fill={GLOW} />
      {[0, 1, 2, 3, 4, 5, 6].map((i) => <Shape key={i} d={`M${144 + i * 29} 62h29v20a14.5 14.5 0 0 1-29 0z`} fill={i % 2 ? ICE : FIRE} />)}
      <Shape d="M186 118h48v22a22 22 0 0 1-22 22h-4a22 22 0 0 1-22-22z" fill={ICE} /><Line d="M234 124h7a9 9 0 0 1 0 18h-8" stroke={ICE} w={6} />
      <Box x={178} y={165} w={62} h={6} fill={RUST} r={3} />
      <g className="go-steam"><Line d="M202 110q-6-8 0-15M218 110q-6-8 0-15" stroke={RUST} w={4} /></g>
      <Box x={134} y={170} w={6} h={36} fill={INK} /><Box x={114} y={164} w={46} h={8} fill={ICE} r={4} />
    </Stage>
  ),
  shop: () => (
    <Stage sky="#31489f" ground="#1b2b6b">
      {[[40, 30], [120, 52], [72, 84], [338, 20]].map(([x, y]) => <Dot key={x} x={x} y={y} r={2.5} fill={ICE} />)}
      <Box x={140} y={58} w={206} h={148} fill={ICE} r={6} />
      <Box x={140} y={58} w={206} h={28} fill={JADE} r={6} /><Box x={140} y={80} w={206} h={8} fill={FIRE} />
      <Box x={152} y={98} w={112} h={80} fill={GLOW} /><Line d="M152 138h112" stroke={RUST} w={5} />
      {[162, 180, 198, 216, 234].map((x, i) => <Box key={x} x={x} y={114} w={12} h={22} fill={[FIRE, COBALT, JADE, COBALT, FIRE][i]} r={3} />)}
      {[162, 184, 206, 230].map((x, i) => <Box key={x} x={x} y={154} w={16} h={22} fill={[COBALT, FIRE, '#ff9a73', JADE][i]} r={3} />)}
      <g className="go-door"><Box x={276} y={98} w={28} h={108} fill={SKY} /></g><Box x={306} y={98} w={28} h={108} fill={SKY} />
      <Line d="M305 98v108" w={3} /><Line d="M312 148v14" w={4} />
      <Box x={152} y={184} w={112} h={22} fill="#c5d5f5" />
    </Stage>
  ),
  subway: () => (
    <Stage sky="#dce7ff" ground="#7f92c4">
      <Box x={-120} y={-120} w={600} h={170} fill={COBALT} /><Box x={-120} y={50} w={600} h={10} fill={FIRE} />
      {[10, 50, 90].map((x) => <Line key={x} d={`M${x} 82v92`} stroke="#c0d1f5" w={2} />)}
      <Box x={22} y={-2} w={96} h={34} fill={ICE} r={6} /><Dot x={42} y={15} r={10} fill={JADE} /><Line d="M62 15h38M90 6l10 9-10 9" w={5} />
      <g className="go-train">
        <Box x={142} y={80} w={260} h={112} fill={ICE} r={18} /><Box x={142} y={152} w={260} h={14} fill={JADE} />
        {[160, 288].map((x) => <Box key={x} x={x} y={96} w={42} h={40} fill={INK} r={7} />)}
        <Box x={216} y={92} w={56} h={100} fill="#bfd0f2" /><Line d="M244 92v100" w={3} />
        <Box x={222} y={98} w={17} h={42} fill={INK} r={4} /><Box x={249} y={98} w={17} h={42} fill={INK} r={4} />
        <Box x={150} y={192} w={250} h={12} fill={INK} />
      </g>
    </Stage>
  ),
  taxi: () => (
    <Stage sky="#ffb89b" ground="#46558f" sun={GLOW}>
      <Shape d="M-120 204V120h50V84h44v60h48v-34h38v50h44V76h46v70h40V98h44v60h40v-46h52v34h60v58z" fill="#e58d6c" />
      {[130, 176, 226, 276, 336].map((x, i) => <Box key={x} x={x + 6} y={i % 2 ? 158 : 128} w={10} h={12} fill={GLOW} />)}
      <g className="go-taxi">
        <Shape d="M152 190v-24q0-12 14-14l22-3 20-25q5-6 13-6h48q9 0 14 7l17 24 22 4q12 3 12 15v22z" fill={FIRE} />
        <Shape d="M200 149l15-19q3-4 8-4h14v23zM245 126h22q5 0 8 4l12 19h-42z" fill={SKY} />
        <Box x={224} y={104} w={34} h={14} fill={ICE} r={4} /><Box x={230} y={109} w={22} h={4} fill={COBALT} />
        <Box x={152} y={168} w={182} h={7} fill={ICE} /><Box x={322} y={160} w={13} h={9} fill={GLOW} r={3} />
        {[192, 296].map((x) => <g key={x}><Dot x={x} y={191} r={17} fill={INK} /><Dot x={x} y={191} r={7} fill={ICE} /></g>)}
      </g>
    </Stage>
  ),
  hotel: () => (
    <Stage sky="#25398a" ground="#16245c">
      <Dot x={92} y={54} r={22} fill={GLOW} /><Dot x={102} y={48} r={19} fill="#25398a" />
      {[[30, 96], [136, 30], [148, 92], [342, 40]].map(([x, y]) => <Dot key={x} x={x} y={y} r={2.5} fill={ICE} />)}
      <Box x={176} y={32} w={136} h={174} fill={FIRE} r={5} /><Box x={168} y={26} w={152} h={12} fill={RUST} r={4} />
      {[0, 1, 2].flatMap((r) => [0, 1, 2, 3].map((c) => <Box key={`${r}${c}`} x={188 + c * 30} y={50 + r * 32} w={18} h={21} fill={(r + c) % 3 ? GLOW : COBALT} r={3} />))}
      <Box x={204} y={150} w={80} h={10} fill={ICE} r={3} /><Box x={220} y={160} w={48} h={46} fill={GLOW} /><Line d="M244 160v46" stroke={RUST} w={3} />
      <Tree x={188} y={206} s={0.6} fill={LEAF} /><Tree x={300} y={206} s={0.6} fill={LEAF} />
      <g className="go-case"><Line d="M136 166v-20h20v20" stroke={ICE} w={5} /><Box x={126} y={164} w={40} h={40} fill={LEAF} r={6} /><Line d="M138 166v36M154 166v36" stroke={JADE} w={4} /></g>
    </Stage>
  ),
  pharmacy: () => (
    <Stage sky="#bfeadc" ground="#57b596" sun={ICE}>
      <Cloud x={116} y={26} s={0.9} />
      <Box x={158} y={64} w={172} h={142} fill={ICE} r={6} /><Box x={150} y={56} w={188} h={26} fill={JADE} r={6} />
      <Box x={170} y={96} w={86} h={74} fill={SKY} /><Box x={270} y={96} w={46} h={110} fill={COBALT} /><Box x={278} y={106} w={30} h={46} fill={SKY} />
      <Box x={182} y={132} w={16} h={38} fill={FIRE} r={4} /><Box x={204} y={120} w={18} h={50} fill={ICE} r={4} /><Box x={228} y={138} w={18} h={32} fill={JADE} r={4} />
      <g className="go-sway"><Line d="M243 56v-8" w={5} /><Box x={220} y={2} w={46} h={46} fill={JADE} r={10} /><Line d="M243 13v24M231 25h24" stroke={ICE} w={10} /></g>
      <Tree x={346} y={206} s={0.9} />
    </Stage>
  ),
  journey: () => (
    <Stage sky={SKY} ground="#4fae90" sun={GLOW}>
      <Shape d="M-120 204 40 120l70 50 92-96 80 84 54-42 150 88z" fill="#7fa6f0" /><Shape d="M202 74l-24 26 14-3 10 9 11-9 13 3z" fill={ICE} />
      <Cloud x={126} y={24} /><Cloud x={296} y={50} s={0.8} />
      <Shape d="M184 204q66-12 40-34t30-32h12q-14 18 14 34t-8 32z" fill={GLOW} />
      <Tree x={176} y={206} s={0.9} /><Tree x={326} y={208} s={1.1} />
      <g className="go-sway"><Line d="M288 206v-66" w={6} /><Shape d="M270 120h42l14 11-14 11h-42z" fill={FIRE} /></g>
    </Stage>
  ),
}

export function Scene({ id, className = '' }: { id: SceneId; className?: string }) {
  return <svg className={`scene ${className}`} viewBox="0 0 360 240" preserveAspectRatio="xMidYMax slice" aria-hidden="true" data-scene={id}>{DRAW[id]()}</svg>
}
