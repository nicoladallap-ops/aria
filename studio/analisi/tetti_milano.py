import json,numpy as np,pickle
D=json.load(open('/tmp/sd/marg/uscita/margini/stazioni.json')); ST=D['st']; R=D['letture']; ser=D['serene']; M={k:v for k,v in ST.items() if 45.40<v[1]<45.60 and 9.05<v[2]<9.32}
print({v[0]:v[3] for v in M.values()}); neb=[t for t in R if t not in ser]
S={s:(X,sl) for s,X,sl in pickle.load(open('/tmp/sd/metar.pkl','rb'))}
def vis(s,t): X=S[s][0]; j=int(round((np.datetime64(t).astype('datetime64[m]').astype(int)-X[0,0])/30)); return X[j,5] if 0<=j<len(X) else np.nan
fit=[t for t in neb if vis('LIML',t)<1]; lib=[t for t in list(R) if vis('LIML',t)>=5]; print('Linate con nebbia',len(fit),'senza',len(lib))
for k,v in M.items():
    def diff(L):
        o=[]
        for t in L:
            r=R.get(t,{}); a=r.get(k,{}).get('T'); b=[r[j]['T'] for j in M if j!=k and 'T' in r.get(j,{})]
            if a is not None and len(b)>=5: o.append(a-np.median(b))
        return (np.mean(o),1.96*np.std(o)/np.sqrt(len(o)),len(o)) if len(o)>4 else None
    f,l=diff(fit),diff(lib)
    if f and l: print(f'{v[0][:34]:34s} nebbia {f[0]:+.2f}±{f[1]:.2f} (n{f[2]})  senza nebbia {l[0]:+.2f}±{l[1]:.2f} (n{l[2]})  differenza {f[0]-l[0]:+.2f}')
