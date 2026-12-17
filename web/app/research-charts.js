import {policyScale} from "./research-chart-scale.mjs";
import style from "./research-charts.module.css";

const n = new Intl.NumberFormat("en-IN");
const rate = new Intl.NumberFormat("en-IN",{style:"percent",minimumFractionDigits:1,maximumFractionDigits:1});
const visits = new Intl.NumberFormat("en-IN",{maximumFractionDigits:1,signDisplay:"exceptZero"});

export function PolicyIntervals({rows,highlight,current}) {
  const axis = policyScale(rows);
  return <figure className={style.chart}>
    <figcaption><strong>Estimated visits gained over random, by allocation</strong>
      <p>Same-size comparisons on the held-out Criteo test. Dots are estimates; lines are paired pointwise 95% intervals. The zero line means no estimated difference.</p>
    </figcaption>
    <div className={style.axis} aria-hidden="true">{axis.ticks.map(t=><span key={t} style={{left:axis.percent(t)+"%"}}>{n.format(t)}</span>)}</div>
    <ul className={style.rows}>{rows.map(row=>{
      const ci=row.support_pass ? row.paired_delta_ci95_visits : null;
      const point=row.model_minus_random_incremental_visits;
      const selected=row.budget_pct===current;
      return <li className={style.row} key={row.budget_pct} data-selected={selected || undefined}>
        <div className={style.header}><strong>{row.budget_pct}% · {n.format(row.selected)} assignments</strong>
          {row.budget_pct===highlight && <span className={style.badge}>Chosen on validation</span>}
          {selected && <span className={style.badge}>Selected</span>}
        </div>
        <div className={style.track} aria-hidden="true">
          {axis.ticks.map(t=><i key={t} className={t===0?style.zero:style.tick} style={{left:axis.percent(t)+"%"}} />)}
          {ci && <>
            <i className={style.interval} style={{left:axis.percent(ci[0])+"%",width:(axis.percent(ci[1])-axis.percent(ci[0]))+"%"}} />
            <i className={style.dot} style={{left:axis.percent(point)+"%"}} />
          </>}
        </div>
        <div className={style.details}>{ci
          ? <><strong>{visits.format(point)} visits</strong> (95% interval {visits.format(ci[0])} to {visits.format(ci[1])})</>
          : <strong>Not shown: insufficient support</strong>}
          <span>{n.format(row.treated)} treated · {n.format(row.control)} control</span>
        </div>
      </li>;
    })}</ul>
    <p className={style.note}>Only these four allocations were evaluated. Intervals condition on the frozen ranking and do not establish live campaign lift.</p>
  </figure>;
}

export function AudienceHoldout({segments}) {
  return <figure className={style.chart}>
    <figcaption><strong>May 8 long-view rate by cohort</strong>
      <p>Observed long views divided by interactions from returning viewers on the holdout day. These are exploratory KuaiRand cohorts, not ad audiences.</p>
    </figcaption>
    <div className={style.axis} aria-hidden="true">{[0,25,50,75,100].map(t=><span key={t} style={{left:t+"%"}}>{t}%</span>)}</div>
    <ul className={style.rows}>{segments.map(s=>{
      const valid=Number.isFinite(s.holdout_long_view_rate) && s.holdout_interactions>0;
      return <li className={style.row} key={s.segment_id}>
        <div className={style.header}><strong>{s.segment_id.replace("segment-","Segment ")}</strong>
          <span className={style.rate}>{valid?rate.format(s.holdout_long_view_rate):"No observed sample"}</span>
        </div>
        <div className={style.track} aria-hidden="true">
          {[0,25,50,75,100].map(t=><i key={t} className={t===0?style.zero:style.tick} style={{left:t+"%"}} />)}
          {valid && <i className={style.bar} style={{width:s.holdout_long_view_rate*100+"%"}} />}
        </div>
        <div className={style.details}>
          <span>{valid ? n.format(s.holdout_long_views)+" of "+n.format(s.holdout_interactions)+" interactions were long views" : "No rate can be calculated"}</span>
          <span>{n.format(s.holdout_returning_viewers)} returning viewers</span>
        </div>
      </li>;
    })}</ul>
    <p className={style.note}>Rates are per interaction, not per viewer. Each viewer can contribute more than one interaction.</p>
  </figure>;
}
