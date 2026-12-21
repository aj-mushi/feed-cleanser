// Multinomial naive Bayes trained on small, bundled topic examples.
const corpus={
'Data analytics':['excel dashboard sql analysis statistics','python analytics data visualization tableau','power bi excel analyst sql datasets'],
Football:['football soccer premier league','match goals striker coach united','football tactics champions midfield soccer'],
Technology:['technology gadgets iphone reviews','software coding developer programming','tech smartphone hardware laptop computer'],
AI:['ai models machine learning','artificial intelligence neural networks','ai llm generative research'],
Books:['books reading library author','novels fiction literature books','book reviews reading stories'],
Gaming:['esports gaming gameplay','gaming xbox playstation controller','video games ea fc'],
Entrepreneurship:['startup business founder','marketing entrepreneurship startup','business growth founders company'],
Science:['space science astronomy','nasa science physics','research scientists chemistry'],
Travel:['travel places explore','vacation destinations tourism','travel adventure hotels'],
Gossip:['gossip celebrity rumors','celebrity scandals gossip','paparazzi rumours celebrity'],
Clickbait:['clickbait shocking unbelievable','shocking click reveal','unbelievable secret clickbait'],
Drama:['drama feuds fighting','beef arguments drama','drama fight feud'],
Education:['education school study','teaching students learning','tutorials lessons courses']
}
function words(s){return s.toLowerCase().match(/[\p{L}\d]+/gu)||[]}
const vocab=new Set(),models=Object.entries(corpus).map(([label,docs])=>{
 const counts=new Map(),tokens=words(docs.join(' '))
 for(const w of tokens){vocab.add(w);counts.set(w,(counts.get(w)||0)+1)}
 return {label,counts,total:tokens.length}
})
function classify(s,topics=[]){
 const all=words(s),tokens=[...new Set(all.filter(w=>vocab.has(w)))]
 const out=topics.filter(t=>words(t).length&&(' '+all.join(' ')+' ').includes(' '+words(t).join(' ')+' '))
 const ranked=models.map(m=>({name:m.label,hits:tokens.filter(w=>m.counts.has(w)).length,
 score:tokens.reduce((a,w)=>a+Math.log(((m.counts.get(w)||0)+1)/(vocab.size+m.total)),0)})).sort((a,b)=>b.score-a.score)
 return [...new Set([...out,...ranked.filter(m=>m.hits>=2&&m.score>=ranked[0].score-1.5).slice(0,3).map(m=>m.name)])]
}
if(typeof module!=='undefined')module.exports=classify
