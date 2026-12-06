import duckdb, geopandas as gpd, pandas as pd
H='/mnt/user-data/uploads/hazard/'
bb="longitude between 120.88 and 121.15 and latitude between 14.33 and 14.80"
pts=duckdb.sql(f"""select g.longitude, g.latitude, g.phl_general_2020 pop, e.phl_elderly_60_plus_2020 eld, c.phl_children_under_five_2020 kid
from (select * from 'phl_general_2020.csv' where {bb}) g
left join (select * from 'phl_elderly_60_plus_2020.csv' where {bb}) e using(longitude,latitude)
left join (select * from 'phl_children_under_five_2020.csv' where {bb}) c using(longitude,latitude)""").df()
print(len(pts))
g=gpd.GeoDataFrame(pts, geometry=gpd.points_from_xy(pts.longitude,pts.latitude), crs=4326)
ncr=gpd.read_file('ncr_adm3.gpkg')[['adm3_pcode','adm3_name','geometry']]
g=gpd.sjoin(g,ncr,predicate='within',how='inner').drop(columns='index_right')
print(len(g), g['pop'].sum())
out=g.groupby(['adm3_pcode','adm3_name'])[['pop','eld','kid']].sum()
for rp,p in [('5','Flood/5yr/MetroManila/MetroManila_Flood_5year.shp'),('25','Flood/25yr/MetroManila/MetroManila_Flood_25year.shp'),('100','Flood/100yr/Metro Manila/MetroManila_Flood_100year.shp')]:
    f=gpd.read_file(H+p); f['geometry']=f.make_valid(); f=f.dissolve(by='Var').reset_index()[['Var','geometry']]
    j=gpd.sjoin(g[['adm3_pcode','pop','eld','kid','geometry']],f,predicate='within',how='inner')
    pv=j.pivot_table(index='adm3_pcode',columns='Var',values='pop',aggfunc='sum').fillna(0)
    pv.columns=[f'f{rp}_pop_c{int(c)}' for c in pv.columns]
    out=out.join(pv,on='adm3_pcode')
    out[f'f{rp}_eld_exposed']=j.groupby('adm3_pcode').eld.sum()
    out[f'f{rp}_kid_exposed']=j.groupby('adm3_pcode').kid.sum()
    print(rp,'done')
out=out.fillna(0).reset_index()
for rp in ['5','25','100']:
    cols=[c for c in out if c.startswith(f'f{rp}_pop_c')]
    out[f'f{rp}_exposed_pct']=out[cols].sum(axis=1)/out['pop']*100
out.round(2).to_csv('exposure_ncr.csv',index=False)
print(out[['adm3_name','pop','f25_exposed_pct','f100_exposed_pct']].round(1).to_string())
