import sys, pandas as pd, numpy as np, matplotlib
matplotlib.use('Agg'); import matplotlib.pyplot as plt
D=sys.argv[1]; OUT=sys.argv[2]
BLUE,ORANGE,GRAY,INK,MUTED,GRID='#2F6BAF','#D9772F','#C9C1B1','#1B2632','#5B6675','#E6E2DA'
plt.rcParams.update({'font.family':'DejaVu Sans','font.size':10,'axes.edgecolor':GRID,'axes.labelcolor':MUTED,
 'xtick.color':MUTED,'ytick.color':MUTED,'axes.spines.top':False,'axes.spines.right':False,'axes.spines.left':False,
 'axes.grid':True,'grid.color':GRID,'grid.linewidth':0.8,'axes.axisbelow':True,'figure.dpi':150})
F=pd.read_parquet(f'{D}/lgu_finance.parquet'); L=pd.read_parquet(f'{D}/lgus.parquet'); P=pd.read_parquet(f'{D}/lgu_projects.parquet')
n=L[L.is_ncr]; ncr=set(n.psgc); f=F[F.psgc.isin(ncr)]
def finish(fig,ax,title,sub,src,name):
    fig.text(0.02,0.97,title,fontsize=12.5,weight='bold',color=INK,va='top')
    fig.text(0.02,0.905,sub,fontsize=9.5,color=MUTED,va='top')
    import textwrap; fig.text(0.02,0.015,textwrap.fill(src,128),fontsize=7.5,color=MUTED,va='bottom')
    fig.savefig(f'{OUT}/{name}.png',facecolor='white'); plt.close(fig)
B=1e9
# 1 spent vs unspent
g=f.groupby('fiscal_year').agg(sp=('ldrrmf_spent','sum'),un=('unspent','sum'),ap=('ldrrmf_approp','sum'),k=('psgc','nunique'))
fig,ax=plt.subplots(figsize=(8,4.4)); fig.subplots_adjust(top=0.80,bottom=0.2,left=0.08,right=0.98)
x=np.arange(len(g)); w=0.6
ax.bar(x,g.sp/B,w,color=BLUE,label='Spent',edgecolor='white',linewidth=1.5)
ax.bar(x,g.un/B,w,bottom=g.sp/B,color=ORANGE,label='Unspent',edgecolor='white',linewidth=1.5)
for i,(u,a) in enumerate(zip(g.un,g.ap)): ax.text(i,a/B+0.25,f'{u/a:.0%} unspent',ha='center',fontsize=8.5,color=INK)
ax.set_xticks(x,[f'{y}\n{k} LGUs' for y,k in zip(g.index,g.k)],fontsize=8.5); ax.set_ylabel('₱ billion (nominal)'); ax.grid(axis='x',visible=False)
ax.legend(frameon=False,loc='upper left',ncol=2)
finish(fig,ax,'About half of Metro Manila\'s disaster fund goes unspent each year','LDRRMF appropriated by the 17 NCR LGUs, split into spent and unspent',
 'Source: BLGF LDRRMF utilization reports, 2018–2025 (ICARE 2026 data repository). Fewer LGUs report before 2022. Unspent balances go to a 5-year trust fund (RA 10121 Sec. 21).','ncr-ldrrmf-spent-unspent')
# 2 share of ARI 2025
y=F[F.fiscal_year==2025].dropna(subset=['ldrrmf_share_ari_pct']); y=y[y.ldrrmf_share_ari_pct.between(0,12)]
rng=np.random.default_rng(1)
fig,ax=plt.subplots(figsize=(8,3.6)); fig.subplots_adjust(top=0.76,bottom=0.25,left=0.17,right=0.98)
ax.axvspan(4.75,5.25,color='#F3EFE6',zorder=0); ax.axvline(5,color=MUTED,lw=1,ls='--')
nat=y[~y.psgc.isin(ncr)]; nn=y[y.psgc.isin(ncr)]
ax.scatter(nat.ldrrmf_share_ari_pct,1+rng.uniform(-.28,.28,len(nat)),s=9,color=GRAY,alpha=.7,lw=0)
ax.scatter(nn.ldrrmf_share_ari_pct,0+rng.uniform(-.2,.2,len(nn)),s=46,color=BLUE,edgecolor='white',lw=1)
ax.set_yticks([0,1],[f'Metro Manila\n({len(nn)} LGUs)',f'Rest of country\n({len(nat):,} LGUs)']); ax.set_ylim(-.6,1.6); ax.set_xlim(0,12)
ax.set_xlabel('LDRRMF as % of same-year regular income (ARI)'); ax.grid(axis='y',visible=False)
ax.text(5.3,1.52,'4.75–5.25%: "at the floor"',fontsize=8.5,color=INK,va='top')
finish(fig,ax,'Most LGUs budget at the legal minimum of 5%',f'2025: {(nat.ldrrmf_share_ari_pct.between(4.75,5.25)).mean():.0%} of LGUs outside NCR and {(nn.ldrrmf_share_ari_pct.between(4.75,5.25)).mean():.0%} in NCR sit at the floor. Dots are LGUs, unnamed.',
 f'Source: BLGF LDRRMF and Annual Regular Income, 2025 (ICARE 2026 data repository). Cities and municipalities; {int((F[F.fiscal_year==2025].ldrrmf_share_ari_pct>12).sum())} above 12% not shown.','share-of-income-2025')
# 3 exposure vs utilization
w3=f[f.fiscal_year.between(2023,2025)].groupby('psgc').fund70_utilization_pct.mean().to_frame().join(n.set_index('psgc')[['exposed_medhigh_pct']])
hi=w3.exposed_medhigh_pct>=35
fig,ax=plt.subplots(figsize=(8,4.4)); fig.subplots_adjust(top=0.80,bottom=0.2,left=0.09,right=0.98)
ax.axvspan(35,80,color='#FBEFE4',zorder=0)
ax.scatter(w3.exposed_medhigh_pct[~hi],w3.fund70_utilization_pct[~hi],s=60,color=BLUE,edgecolor='white',lw=1.5,label=f'Under 35% of residents in flood zones ({(~hi).sum()} LGUs)')
ax.scatter(w3.exposed_medhigh_pct[hi],w3.fund70_utilization_pct[hi],s=60,color=ORANGE,edgecolor='white',lw=1.5,label=f'35% or more ({hi.sum()} LGUs)')
for m,c,xx in [(w3.fund70_utilization_pct[~hi].median(),BLUE,(10,35)),(w3.fund70_utilization_pct[hi].median(),ORANGE,(35,80))]:
    ax.hlines(m,*xx,color=c,lw=2); ax.text(xx[1]-0.5,m+2.5,f'median {m:.0f}%',ha='right',fontsize=8.5,color=INK)
ax.set_xlim(10,80); ax.set_ylim(-4,106); ax.set_xlabel('Residents in medium or high 100-year flood zones (%)'); ax.set_ylabel('70% fund spent, avg 2023–2025 (%)')
ax.legend(frameon=False,loc='lower left',fontsize=8.5)
finish(fig,ax,'The most flood-exposed LGUs spend the least of their mitigation fund','Metro Manila LGUs, unnamed. 17 LGUs: a pattern to watch, not a measured effect.',
 'Sources: BLGF LDRRMF utilization 2023–2025; UPRI Project NOAH 100-year flood hazard (ODbL); Meta High Resolution Population Density 2020 (CC BY 4.0).','exposure-vs-fund-use')
# 4 dpwh vs ldrrmf
d=P[P.psgc.isin(ncr)].groupby('infra_year').cost.sum()/B; l=f.groupby('fiscal_year').ldrrmf_approp.sum()/B
yrs=list(range(2019,2026)); x=np.arange(len(yrs)); w=0.38
fig,ax=plt.subplots(figsize=(8,4.4)); fig.subplots_adjust(top=0.80,bottom=0.2,left=0.08,right=0.98)
ax.bar(x-w/2-0.01,[l.get(t,0) for t in yrs],w,color=BLUE,label='LDRRMF of the 17 NCR LGUs')
ax.bar(x+w/2+0.01,[d.get(t,0) for t in yrs],w,color=ORANGE,label='DPWH flood-control contracts in NCR')
for i,t in enumerate(yrs):
    if d.get(t,0)>5: ax.text(i+w/2,d[t]+0.3,f'₱{d[t]:.1f}B',ha='center',fontsize=8.5,color=INK)
ax.set_xticks(x,yrs); ax.set_ylabel('₱ billion (nominal)'); ax.grid(axis='x',visible=False); ax.legend(frameon=False,loc='upper left')
finish(fig,ax,'National flood works in Metro Manila are about twice the local disaster budget','2022–2024: ₱48.0B of DPWH flood-control contracts vs ₱23.1B of LDRRMF, planned separately',
 'Sources: BetterGov flood-control projects joined to DPWH contracts by program year; BLGF LDRRMF (ICARE 2026 data repository). DPWH data concentrate in 2022–2024.','dpwh-vs-ldrrmf')
print('ok', w3.fund70_utilization_pct[hi].median(), w3.fund70_utilization_pct[~hi].median(), w3.exposed_medhigh_pct.describe())
# 5 where the flood-exposed live vs where the money goes
nx=n.set_index('psgc'); hi5=nx.exposed_medhigh_pct>=35
ap=f[f.fiscal_year.between(2023,2025)].groupby('psgc').ldrrmf_approp.mean()
dp=P[P.psgc.isin(ncr)&P.infra_year.between(2018,2025)].groupby('psgc').cost.sum().reindex(nx.index).fillna(0)
expo=nx.ex_f100_pop_c2+nx.ex_f100_pop_c3
rows=[('Residents',nx.ex_pop),('Residents in medium or high\n100-year flood zones',expo),('LDRRMF appropriated\n(2023–2025 average)',ap.reindex(nx.index)),('DPWH flood-control contracts\n(2018–2025)',dp)]
vals=[s[hi5].sum()/s.sum()*100 for _,s in rows]
fig,ax=plt.subplots(figsize=(8,3.8)); fig.subplots_adjust(top=0.76,bottom=0.2,left=0.30,right=0.96)
yy=np.arange(len(rows))[::-1]
ax.barh(yy,vals,0.58,color=[GRAY,ORANGE,BLUE,BLUE])
for yv,v in zip(yy,vals): ax.text(v+1,yv,f'{v:.0f}%',va='center',fontsize=9,color=INK)
ax.set_yticks(yy,[r[0] for r in rows],fontsize=8.5); ax.set_xlim(0,60); ax.set_xlabel(f'Share of the Metro Manila total held by the {hi5.sum()} most flood-exposed LGUs (%)'); ax.grid(axis='y',visible=False)
finish(fig,ax,'Half the flood-exposed residents, under a third of the disaster fund',f'The {hi5.sum()} NCR LGUs with 35% or more of residents in medium or high 100-year flood zones, unnamed',
 'Sources: UPRI Project NOAH 100-year flood hazard (ODbL); Meta High Resolution Population Density 2020 (CC BY 4.0); BLGF LDRRMF 2023–2025; BetterGov flood-control projects joined to DPWH contracts (nominal).','exposure-vs-funding-shares')
print('shares',dict(zip([r[0] for r in rows],np.round(vals,1))))
