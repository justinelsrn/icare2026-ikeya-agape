import geopandas as gpd, pandas as pd, glob, time
H='/mnt/user-data/uploads/hazard/'
ncr=gpd.read_file('/home/user/work/ncr_adm3.gpkg')[['adm3_pcode','adm3_name','adm2_name','area_sqkm','geometry']].to_crs(32651)
ncr['a']=ncr.area
layers={'flood5':('Flood/5yr/MetroManila/MetroManila_Flood_5year.shp','Var'),
'flood25':('Flood/25yr/MetroManila/MetroManila_Flood_25year.shp','Var'),
'flood100':('Flood/100yr/Metro Manila/MetroManila_Flood_100year.shp','Var'),
'landslide':('Landslide/LandslideHazards/MetroManila/MetroManila_LandslideHazards.shp','HAZ')}
for i in range(1,5): layers[f'ssa{i}']=(f'Storm Surge/StormSurgeAdvisory{i}/MetroManila/MetroManila_StormSurge_SSA{i}.shp','HAZ')
out=ncr[['adm3_pcode','adm3_name','adm2_name','area_sqkm']].copy()
for k,(p,f) in layers.items():
    t=time.time(); g=gpd.read_file(H+p)
    print(k,len(g),g.columns.tolist(),g.crs, sorted(g[f].unique()) if f in g else 'NOFIELD')
    if f not in g: f=[c for c in g.columns if c!='geometry'][0]
    g=g.to_crs(32651); g['geometry']=g.make_valid(); g=g.dissolve(by=f).reset_index()
    x=gpd.overlay(ncr[['adm3_pcode','a','geometry']], g[[f,'geometry']], how='intersection', keep_geom_type=True)
    x['share']=x.area/x['a']*100
    pv=x.pivot_table(index='adm3_pcode',columns=f,values='share',aggfunc='sum').fillna(0)
    pv.columns=[f'{k}_c{int(c)}_pct' for c in pv.columns]
    out=out.merge(pv,left_on='adm3_pcode',right_index=True,how='left')
    print(' done',round(time.time()-t))
out=out.fillna(0).round(2)
out.to_csv('/home/user/work/hazard_by_lgu_ncr.csv',index=False)
print(out.to_string())
