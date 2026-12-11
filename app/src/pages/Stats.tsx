import { useMemo } from 'react'
import { IconChart } from '../components/icons'
import { Empty, PageHead } from '../components/ui'
import { useStore } from '../lib/store'
import { avg, fmtScore } from '../lib/format'
import { PEOPLE, placeLabel } from '../lib/types'

export function Stats() {
  const movies = useStore((s) => s.movies)

  const s = useMemo(() => {
    const seen = movies.filter((m) => m.status === 'vista')
    const year = String(new Date().getFullYear())
    const both = seen.filter((m) => m.ratingJuandi !== null && m.ratingLeli !== null)
    const places = new Map<string, number>()
    for (const m of seen) {
      const p = placeLabel(m.place?.trim() || null) || 'Sin lugar'
      places.set(p, (places.get(p) ?? 0) + 1)
    }
    const top = [...seen]
      .map((m) => ({ m, a: avg([m.ratingJuandi, m.ratingLeli]) }))
      .filter((x) => x.a !== null)
      .sort((a, b) => b.a! - a.a!)
      .slice(0, 5)
    const disagreements = both
      .map((m) => ({ m, d: m.ratingJuandi! - m.ratingLeli! }))
      .filter((x) => x.d !== 0)
      .sort((a, b) => Math.abs(b.d) - Math.abs(a.d))
      .slice(0, 5)
    const agree = both.filter((m) => m.ratingJuandi === m.ratingLeli).length
    return {
      seen: seen.length,
      thisYear: seen.filter((m) => m.watchedOn?.startsWith(year)).length,
      pending: movies.length - seen.length,
      avgJ: avg(seen.map((m) => m.ratingJuandi)),
      avgL: avg(seen.map((m) => m.ratingLeli)),
      places: [...places.entries()].sort((a, b) => b[1] - a[1]),
      top,
      disagreements,
      agreePct: both.length ? Math.round((agree / both.length) * 100) : null,
      year,
    }
  }, [movies])

  const topPlace = s.places[0]

  return (
    <>
      <PageHead title="Estadísticas" back />
      <p className="muted small" style={{ margin: '-12px 0 24px' }}>
        De las películas que han visto juntos.
      </p>

      {s.seen === 0 ? (
        <Empty icon={<IconChart />} text="Cuando califiquen su primera película, aquí verán sus números." />
      ) : (
        <>
          <div className="stat-row">
            <div>
              <div className="stat-num">{s.seen}</div>
              <div className="stat-lbl">vistas</div>
            </div>
            <div>
              <div className="stat-num">{s.thisYear}</div>
              <div className="stat-lbl">en {s.year}</div>
            </div>
            <div>
              <div className="stat-num">{s.agreePct === null ? '–' : `${s.agreePct} %`}</div>
              <div className="stat-lbl">misma nota</div>
            </div>
          </div>

          <section className="section">
            <h2 className="section-title">¿Quién es más exigente?</h2>
            <div className="bars">
              {(
                [
                  [PEOPLE.juandi, s.avgJ, ''],
                  [PEOPLE.leli, s.avgL, 'alt'],
                ] as const
              ).map(([name, v, cls]) => (
                <div className="bar-row" key={name}>
                  <span>{name}</span>
                  <div className="bar-track">
                    <div className={`bar-fill ${cls}`} style={{ width: `${((v ?? 0) / 5) * 100}%` }} />
                  </div>
                  <b>{fmtScore(v)}</b>
                </div>
              ))}
            </div>
            {topPlace && (
              <p className="muted small" style={{ marginTop: 16 }}>
                Casi siempre en {topPlace[0].toLowerCase()} ({topPlace[1]} de {s.seen}).
              </p>
            )}
          </section>

          {s.top.length > 0 && (
            <section className="section">
              <h2 className="section-title">Las mejores</h2>
              <div className="rows">
                {s.top.map(({ m, a }, i) => (
                  <div className="row" key={m.id} style={{ minHeight: 48 }}>
                    <span className="row-ico muted">{i + 1}</span>
                    <span className="row-main">
                      <strong>{m.title}</strong>
                    </span>
                    <span className="row-end">★ {fmtScore(a)}</span>
                  </div>
                ))}
              </div>
            </section>
          )}

          {s.disagreements.length > 0 && (
            <section className="section">
              <h2 className="section-title">Donde no estamos de acuerdo</h2>
              <div className="rows">
                {s.disagreements.map(({ m, d }) => (
                  <div className="row" key={m.id} style={{ minHeight: 48 }}>
                    <span className="row-main">
                      <strong>{m.title}</strong>
                      <span>
                        {PEOPLE.juandi} {fmtScore(m.ratingJuandi)} · {PEOPLE.leli} {fmtScore(m.ratingLeli)}
                      </span>
                    </span>
                    <span className="row-end accent">{fmtScore(Math.abs(d))}</span>
                  </div>
                ))}
              </div>
            </section>
          )}
        </>
      )}
    </>
  )
}
