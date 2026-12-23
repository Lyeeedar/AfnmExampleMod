import { physicalStatistics as stats, physicalStatToName } from 'afnm-types';
/** @jsxRuntime classic */
import React, { useState } from 'react';
import { game, exportsForGame } from './api';
import { eligible, previewPillar } from './preview';
import type {
  ModOptionsFC,
  PhysicalStatistic,
  RootState,
  BreakthroughState,
} from 'afnm-types';
import { total, type StartingStats } from './allocation';
import { initial, arts, paths, rebuild, apply, type Draft } from './rebuild';

const t = game.utils?.t;
const title = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
function Select({
  label,
  value,
  choices,
  onChange,
}: {
  label: string;
  value: string;
  choices: string[];
  onChange: (name: string) => void;
}) {
  return (
    <label>
      {label}
      <select value={value} onChange={(e) => onChange(e.target.value)}>
        {[...new Set([...choices, value])].map((name) => (
          <option key={name} value={name}>
            {name ? t(title(name)) : t('None', {}, 'respec')}
          </option>
        ))}
      </select>
    </label>
  );
}
function Section({
  heading,
  hint,
  children,
}: {
  heading: string;
  hint: string;
  children: React.ReactNode;
}) {
  return (
    <details>
      <summary>
        <span>{heading}</span>
        <small>{hint}</small>
      </summary>
      <div className="rc-body">{children}</div>
    </details>
  );
}
function Points({
  label,
  values,
  left,
  onChange,
  base = false,
}: {
  label: string;
  values: StartingStats;
  left: number;
  onChange: (next: StartingStats) => void;
  base?: boolean;
}) {
  function change(k: PhysicalStatistic, n: -1 | 1) {
    if (base) return exportsForGame().utils.adjustStartingStat(values, k, n);
    return left < n || values[k] + n < 0
      ? values
      : { ...values, [k]: values[k] + n };
  }
  return (
    <fieldset>
      <legend>
        {label} · {t('{count} left', { count: left }, 'respec')}
      </legend>
      <div className="rc-grid">
        {stats.map((k) => (
          <div key={k}>
            {t(physicalStatToName[k], {}, 'physicalStat')}
            <div>
              <button
                aria-label={t(
                  'Decrease {stat}',
                  {
                    stat: t(physicalStatToName[k], {}, 'physicalStat'),
                  },
                  'respec',
                )}
                disabled={change(k, -1) === values}
                onClick={() => onChange(change(k, -1))}
              >
                −
              </button>
              <strong>{values[k]}</strong>
              <button
                aria-label={t(
                  'Increase {stat}',
                  {
                    stat: t(physicalStatToName[k], {}, 'physicalStat'),
                  },
                  'respec',
                )}
                disabled={change(k, 1) === values}
                onClick={() => onChange(change(k, 1))}
              >
                +
              </button>
            </div>
          </div>
        ))}
      </div>
    </fieldset>
  );
}

type Pillar = NonNullable<BreakthroughState['pillarCreation']>;
function PillarEditor({
  pillar,
  state,
  onChange,
}: {
  pillar: Pillar;
  state: RootState;
  onChange: (p: Pillar) => void;
}) {
  const [selected, setCell] = useState(pillar.grid[0]);
  const cell = pillar.grid.includes(selected) ? selected : pillar.grid[0];
  const layouts = state.player.player.storedPillarLayouts ?? [];
  function load(layout: Pick<Pillar, 'grid' | 'shards'>) {
    if (!layout.grid.length) return;
    onChange({ ...pillar, grid: layout.grid, shards: layout.shards });
    setCell(layout.grid[0]);
  }
  const adjacent = new Set<string>();
  for (const tile of pillar.grid) {
    const match = /^(-?\d+)-(-?\d+)$/.exec(tile);
    if (!match) continue;
    const x = Number(match[1]),
      y = Number(match[2]);
    for (const [dx, dy] of [
      [1, 0],
      [0, 1],
      [-1, 0],
      [0, -1],
    ]) {
      const id = x + dx + '-' + (y + dy);
      if (!pillar.grid.includes(id)) adjacent.add(id);
    }
  }
  const canExtend =
    adjacent.size > 0 &&
    previewPillar(state, {
      ...pillar,
      grid: [...pillar.grid, ...[...adjacent].slice(0, 1)],
    });

  const at = (tile: string) =>
    pillar.shards.find((s) => s.pos.x + '-' + s.pos.y === tile);
  const placed = at(cell);
  const item = placed && game.gameData.items[placed.shard];
  const names = new Set(
    state.breakthrough.pillarCreation?.shards.map((s) => s.shard),
  );
  for (const i of state.inventory.items)
    if (game.gameData.items[i.name]?.kind === 'pillar_shard') names.add(i.name);
  const others = pillar.shards.filter((s) => s !== placed);
  function place(shard: string, rotation = 0, variantIndex = 0) {
    const match = /^(-?\d+)-(-?\d+)$/.exec(cell);
    if (!match) return;
    const pos = { x: Number(match[1]), y: Number(match[2]), rotation };
    onChange({
      ...pillar,
      shards: shard ? [...others, { shard, pos, variantIndex }] : others,
    });
  }
  const preview = previewPillar(state, pillar);
  return (
    <fieldset>
      <legend>{t('Pillar', {}, 'respec')}</legend>
      {!!layouts.length && (
        <label>
          {t('Copy saved layout', {}, 'respec')}
          <select
            value=""
            onChange={(e) => {
              const found = layouts.find((l) => l.id === e.target.value);
              if (found) load(found.layout);
            }}
          >
            <option value="">{t('Choose layout', {}, 'respec')}</option>
            {layouts.map((l) => (
              <option key={l.id} value={l.id}>
                {l.name || l.id}
              </option>
            ))}
          </select>
        </label>
      )}
      {canExtend && (
        <label>
          {t('Add tile', {}, 'respec')}
          <select
            value=""
            onChange={(e) => {
              const next = e.target.value;
              if (!adjacent.has(next)) return;
              onChange({ ...pillar, grid: [...pillar.grid, next] });
              setCell(next);
            }}
          >
            <option value="">{t('Choose position', {}, 'respec')}</option>
            {[...adjacent].map((pos) => (
              <option key={pos} value={pos}>
                {pos}
              </option>
            ))}
          </select>
        </label>
      )}
      {preview && (
        <p>
          {t(
            'Active: {count} · Stability: {value} · Negative stability: {negative}',
            {
              count: preview.pillar.activatedShards.length,
              value: preview.stability,
              negative: preview.negativeStability,
            },
            'respec',
          )}
        </p>
      )}
      <label>
        {t('Tile', {}, 'respec')}
        <select value={cell} onChange={(e) => setCell(e.target.value)}>
          {pillar.grid.map((pos) => (
            <option key={pos} value={pos}>
              {pos} · {t(at(pos)?.shard ?? t('Empty', {}, 'respec'))}
              {preview?.pillar.activatedShards.some((a) => a.position === pos)
                ? ' ✓'
                : ''}
            </option>
          ))}
        </select>
      </label>
      {!placed && pillar.grid.length > 1 && (
        <button
          onClick={() =>
            load({
              ...pillar,
              grid: pillar.grid.filter((tile) => tile !== cell),
            })
          }
        >
          {t('Remove empty tile', {}, 'respec')}
        </button>
      )}
      <Select
        label={t('Shard', {}, 'respec')}
        value={placed?.shard ?? ''}
        onChange={(v) => place(v)}
        choices={['', ...[...names].sort()]}
      />
      {placed && item?.kind === 'pillar_shard' && (
        <>
          <label>
            {t('Rotation', {}, 'respec')}
            <select
              value={placed.pos.rotation}
              onChange={(e) =>
                place(placed.shard, Number(e.target.value), placed.variantIndex)
              }
            >
              {[0, 1, 2, 3].map((i) => (
                <option key={i} value={i}>
                  {90 * i}°
                </option>
              ))}
            </select>
          </label>
          {item.variants && item.variants.length > 1 && (
            <label>
              {t('Variant', {}, 'respec')}
              <select
                value={placed.variantIndex ?? 0}
                onChange={(e) =>
                  place(
                    placed.shard,
                    placed.pos.rotation,
                    Number(e.target.value),
                  )
                }
              >
                {item.variants.map((v, i) => (
                  <option key={i} value={i}>
                    {t(v.displayName ?? v.title)}
                  </option>
                ))}
              </select>
            </label>
          )}
        </>
      )}
    </fieldset>
  );
}

export const Options: ModOptionsFC = ({ api }) =>
  api.hasSave ? <Editor api={api} /> : null;
const Editor: ModOptionsFC = ({ api }) => (
  <div
    style={{
      position: 'absolute',
      inset: 0,
      boxSizing: 'border-box',
      padding: '28px clamp(24px, 4vw, 40px) 32px',
      backgroundColor: '#241e19',
      backgroundImage:
        'radial-gradient(ellipse at top, #3b3025, transparent 80%)',
      boxShadow: 'inset 0 0 30px #100c09',
      color: '#f4e6c9',
    }}
  >
    <EditorContents api={api} />
  </div>
);
const EditorContents: ModOptionsFC = ({ api }) => {
  const Button = api.components.GameButton;
  const [state] = useState(() => game.getGameStateSnapshot());
  const [start] = useState(() => initial(state));
  const [draft, set] = useState(start);
  const [message, say] = useState('');
  const [done, finish] = useState(false);
  const { bt, child, base } = draft;
  const { majorWorldAspects: mainAspects } = exportsForGame().gameData;
  const { remainingStatPoints, getStatBirthBackground } =
    exportsForGame().utils;
  const { completed } = start;
  const forge = completed.includes('bodyForging')
      ? bt.bodyForging?.forging
      : undefined,
    opening = completed.includes('meridianOpening')
      ? bt.greaterMeridianOpening
      : undefined,
    art = completed.includes('qiCondensation')
      ? bt.qiCondensation?.art
      : undefined,
    life = completed.includes('lifeFlourishing')
      ? bt.lifeFlourishing
      : undefined;
  function update(patch: Partial<Draft>) {
    say('');
    set({ ...draft, ...patch });
  }
  function change(patch: Partial<BreakthroughState>) {
    update({ bt: { ...bt, ...patch } });
  }
  function choose(
    realm: keyof typeof bt.previous,
    name: string,
    patch: Partial<BreakthroughState> = {},
  ) {
    const old = bt.previous[realm];
    change({
      ...patch,
      previous: old
        ? { ...bt.previous, [realm]: { ...old, name } }
        : bt.previous,
    });
  }
  function toggle(k: PhysicalStatistic) {
    if (!forge) return;
    const forgedStats = { ...forge.forgedStats, [k]: !forge.forgedStats[k] };
    const opened = { ...opening?.opened };
    delete opened[k];
    change({
      bodyForging: { ...bt.bodyForging, forging: { ...forge, forgedStats } },
      greaterMeridianOpening: opening
        ? { ...opening, opened, count: Object.keys(opened).length }
        : bt.greaterMeridianOpening,
    });
  }
  function awaken(k: PhysicalStatistic, path: string) {
    if (!opening) return;
    const opened = { ...opening.opened };
    if (path) opened[k] = path;
    else delete opened[k];
    change({
      greaterMeridianOpening: {
        ...opening,
        opened,
        count: Object.keys(opened).length,
      },
    });
  }
  if (done)
    return (
      <p>
        {t(
          'Character rebuilt. Close this window to return to the game.',
          {},
          'respec',
        )}
      </p>
    );
  if (state.combat.playerState || state.crafting.progressState)
    return (
      <p>{t('Finish combat or crafting before rebuilding.', {}, 'respec')}</p>
    );
  let result: ReturnType<typeof rebuild> | undefined;
  let error = '';
  try {
    result = rebuild(state, start, draft);
  } catch (e) {
    error = e instanceof Error ? e.message : String(e);
  }
  const p = state.player.player;
  const pointsFor = (source: Draft['rows'][number]['source']) =>
    draft.rows.map(
      (r, i) =>
        r.source === source && (
          <Points
            key={r.label}
            label={t(r.label)}
            values={r.values}
            left={total(start.rows[i].values) - total(r.values)}
            onChange={(values) =>
              update({
                rows: draft.rows.map((row) =>
                  row === r ? { ...r, values } : row,
                ),
              })
            }
          />
        ),
    );
  const forgings = forge && forge.count > 0 && (
    <fieldset>
      <legend>
        {t('Forgings', {}, 'respec')} ·{' '}
        {t('Choose {count}', { count: forge.count }, 'respec')}
        {opening?.open && (
          <>
            {' '}
            ·{' '}
            {t(
              'Awaken {count}',
              { count: start.bt.greaterMeridianOpening?.count ?? 0 },
              'respec',
            )}
          </>
        )}
      </legend>
      {stats.map((k) => (
        <div
          key={k}
          style={{
            display: 'flex',
            flexWrap: 'wrap',
            justifyContent: 'space-between',
          }}
        >
          <label>
            <input
              type="checkbox"
              disabled={!opening && !!bt.greaterMeridianOpening?.opened[k]}
              checked={forge.forgedStats[k]}
              onChange={() => toggle(k)}
            />
            {t(physicalStatToName[k], {}, 'physicalStat')}
          </label>
          {opening?.open && forge.forgedStats[k] && (
            <Select
              label={t('Path', {}, 'respec')}
              value={opening.opened[k] ?? ''}
              choices={['', ...paths(k)]}
              onChange={(v) => awaken(k, v)}
            />
          )}
        </div>
      ))}
    </fieldset>
  );
  const artChoice = art && (
    <Select
      key="qiCondensation"
      label={t('Condensation art', {}, 'respec')}
      value={art.name}
      onChange={(name) => {
        const next = arts().find((a) => a.name === name);
        if (next)
          choose('qiCondensation', next.artName, {
            qiCondensation: {
              ...bt.qiCondensation,
              art: { ...art, name },
            },
          });
      }}
      choices={arts()
        .filter((a) =>
          game.gameData.breakthroughs.qiCondensation.some(
            (b) => b.name === a.artName,
          ),
        )
        .map((a) => a.name)
        .sort()}
    />
  );
  const majorChoices = completed.map((realm) => {
    if (realm === 'qiCondensation') return artChoice;
    const prior = bt.previous[realm];
    if (!prior || game.gameData.breakthroughs[realm].length < 2) return null;
    const choices = game.gameData.breakthroughs[realm]
      .filter(
        (b) => b.name === start.bt.previous[realm]?.name || eligible(b, p, bt),
      )
      .map((b) => b.name);
    return choices.length > 1 ? (
      <Select
        key={realm}
        label={t(title(realm.replace(/([A-Z])/g, ' $1')))}
        value={prior.name}
        choices={choices}
        onChange={(name) => choose(realm, name)}
      />
    ) : null;
  });
  const pillar =
    completed.includes('pillarCreation') && bt.pillarCreation?.grid.length ? (
      <PillarEditor
        pillar={bt.pillarCreation}
        state={state}
        onChange={(pillarCreation) => change({ pillarCreation })}
      />
    ) : null;
  const aspect = life?.worldAspectId && (
    <Select
      label={t('World aspect', {}, 'respec')}
      value={life.worldAspectId}
      choices={mainAspects.map((a) => a.id)}
      onChange={(worldAspectId) =>
        change({ lifeFlourishing: { ...life, worldAspectId } })
      }
    />
  );
  const hasMinor = draft.rows.some((r) => r.source === 'minor');
  const hasOrb = draft.rows.some((r) => r.source === 'orb');
  const hasPills = draft.rows.some((r) => r.source !== 'minor');
  const hasBreakthroughs =
    forgings || majorChoices.some(Boolean) || aspect || hasMinor;
  const breakthroughHint = [
    forgings && t('Forgings', {}, 'respec'),
    opening?.open && t('Awakenings', {}, 'respec'),
    majorChoices.some(Boolean) && t('Realm choices', {}, 'respec'),
    aspect && t('World aspect', {}, 'respec'),
    hasMinor && t('Minor stats', {}, 'respec'),
  ]
    .filter(Boolean)
    .join(', ');

  return (
    <div className="respec">
      <style>{`
 .respec{box-sizing:border-box;width:100%;min-width:0;height:100%;display:flex;flex-direction:column;container-type:inline-size;font-size:15px;overflow-wrap:anywhere}
 .respec .rc-fields{flex:1;min-height:0;overflow-y:auto;padding:0 6px 8px 0;scrollbar-gutter:stable}
 .respec h3{margin:6px 0 16px;font-size:19px}
 .respec details{margin:0 0 12px;border-radius:6px;border:1px solid #86633d;background:#241e19}
 .respec summary{cursor:pointer;list-style:none;position:relative;padding:12px 42px 12px 15px;border-radius:5px;background:linear-gradient(100deg,#493624,#32261c);color:#f9d68f}
 .respec summary:hover,.respec summary:focus-visible{background:#54402b;outline:1px solid #e3b469}
 .respec summary span{font-weight:bold;letter-spacing:1.5px;text-transform:uppercase}
 .respec summary small{display:block;margin-top:4px;color:#e5cfac;font-size:14px}
 .respec summary::after{content:'+';position:absolute;right:16px;top:50%;transform:translateY(-50%);font-size:24px}
 .respec details[open]>summary::after{content:'−'}
 .respec .rc-body{padding:4px 12px 12px}
 .respec p{margin:10px 4px;font-size:14px;color:#d7c4a9}
 .respec fieldset{border:1px solid #a58b5b88;margin:14px 0;padding:10px 6px;border-radius:6px;min-width:0}
 .respec legend,.respec strong{color:#f2cf88;padding:0 4px}
 .respec legend{max-width:100%;box-sizing:border-box}
 .respec label{display:flex;justify-content:space-between;align-items:center;margin:6px;gap:8px;min-width:0;flex-wrap:wrap}
 .respec select,.respec .rc-grid button{box-sizing:border-box;background:#21232a;color:#f4e6c9;border:1px solid #a58b5b88;border-radius:4px;padding:5px;cursor:pointer;min-width:0;max-width:100%}
 .respec .rc-grid button{width:24px;padding:4px 0}
 .respec button:disabled{opacity:.35}
 .respec .rc-grid{display:grid;grid-template-columns:repeat(6,minmax(0,1fr));gap:10px 3px;text-align:center}
 .respec .rc-grid>div>div{display:flex;align-items:center;justify-content:center;margin-top:4px}
 .respec footer{background:#241e19;flex:none;padding:10px 0 0;border-top:1px solid #a58b5b}
 .respec footer strong{padding:0}
 .respec [role=status]{max-height:12vh;overflow:auto}
 @container (max-width:600px){.respec fieldset .rc-grid{grid-template-columns:repeat(3,minmax(0,1fr))}}
 @container (max-width:460px){.respec footer .rc-grid{grid-template-columns:repeat(3,minmax(0,1fr))}}
 @container (max-width:350px){.respec fieldset .rc-grid{grid-template-columns:repeat(2,minmax(0,1fr))}}
 `}</style>
      <div className="rc-fields">
        <h3>
          {t('Respec')} {p.forename} {p.surname}
        </h3>
        <Section
          heading={t('Background', {}, 'respec')}
          hint={t('Starting stats, childhood and treasure', {}, 'respec')}
        >
          <p>
            {t(
              'Use the minus button to free points, then spend them with the plus button.',
              {},
              'respec',
            )}
          </p>
          {start.estimated && base && (
            <p>
              {t(
                'Starting stats are estimated from your birth and current totals.',
                {},
                'respec',
              )}
            </p>
          )}
          {!base && (
            <p>
              {t(
                'The original point buy could not be verified. Starting stats are preserved.',
                {},
                'respec',
              )}
            </p>
          )}
          {base && start.birth && (
            <Points
              base
              label={
                t('Starting stats', {}, 'respec') +
                ' · ' +
                t(getStatBirthBackground(base).name)
              }
              values={base}
              left={remainingStatPoints(base)}
              onChange={(base) => update({ base })}
            />
          )}
          {child && (
            <Select
              label={t('Childhood', {}, 'respec')}
              value={child.name}
              choices={game.gameData.backgrounds.child.map((b) => b.name)}
              onChange={(name) =>
                update({
                  child: game.gameData.backgrounds.child.find(
                    (b) => b.name === name,
                  ),
                })
              }
            />
          )}
          {draft.treasure && (
            <Select
              label={t('Starting treasure', {}, 'respec')}
              value={draft.treasure.name}
              choices={game.gameData.startingTreasures.map((t) => t.name)}
              onChange={(name) =>
                update({
                  treasure: game.gameData.startingTreasures.find(
                    (t) => t.name === name,
                  ),
                })
              }
            />
          )}
        </Section>
        {hasBreakthroughs && (
          <Section
            heading={t('Breakthroughs', {}, 'respec')}
            hint={breakthroughHint}
          >
            {forgings}
            {majorChoices}
            {aspect}
            {hasMinor && start.estimatedSplit && (
              <p>
                {t(
                  'The original allocation of minor breakthrough points is estimated.',
                  {},
                  'respec',
                )}
              </p>
            )}
            {pointsFor('minor')}
          </Section>
        )}
        {pillar && (
          <Section
            heading={t('Pillar', {}, 'respec')}
            hint={t('Tiles, shards and saved layouts', {}, 'respec')}
          >
            {pillar}
          </Section>
        )}
        {hasPills && (
          <Section
            heading={t('Pills', {}, 'respec')}
            hint={
              hasOrb
                ? t('Stat pills and choice orbs', {}, 'respec')
                : t('Reassign consumed stat pills', {}, 'respec')
            }
          >
            <p>
              {t(
                'Move points within each group. Your lifetime pill counts stay the same.',
                {},
                'respec',
              )}
            </p>
            {pointsFor('pill')}
            {hasOrb && start.estimatedSplit && (
              <p>
                {t(
                  'The original allocation of orb points is estimated.',
                  {},
                  'respec',
                )}
              </p>
            )}
            {pointsFor('orb')}
          </Section>
        )}
        {start.unassigned && (
          <p>{t('Unmatched points stay where they are.', {}, 'respec')}</p>
        )}
      </div>
      <footer>
        {result && (
          <>
            <div style={{ marginBottom: 6, color: '#eac17b' }}>
              {t('Current → Proposed', {}, 'respec')}
            </div>
            <div className="rc-grid">
              {stats.map((k) => (
                <div key={k}>
                  {t(physicalStatToName[k], {}, 'physicalStat')}
                  <br />
                  {p.physicalStats[k]} →{' '}
                  <strong>{result.player.physicalStats[k]}</strong>
                </div>
              ))}
            </div>
          </>
        )}
        <div role="status" style={{ color: '#ffb595' }}>
          {message || error || result?.errors.join(' ')}
        </div>
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            flexWrap: 'wrap',
            gap: 6,
            marginTop: 8,
          }}
        >
          <Button
            onClick={() => {
              set(start);
              say('');
            }}
          >
            {t('Reset changes', {}, 'respec')}
          </Button>
          <Button
            disabled={!result || !!result.errors.length || draft === start}
            onClick={() => {
              if (!result) return;
              try {
                apply(api, state, result);
                finish(true);
              } catch (e) {
                say(e instanceof Error ? e.message : String(e));
              }
            }}
          >
            {t('Rebuild character', {}, 'respec')}
          </Button>
        </div>
      </footer>
    </div>
  );
};
