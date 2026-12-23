#!/bin/bash
# Downloads every item in Wikidata (CC0) that lists a social media username, with what it is known for.
set -e; mkdir -p out; cd out
Q=https://qlever.dev/api/wikidata
P='PREFIX wdt: <http://www.wikidata.org/prop/direct/> PREFIX wd: <http://www.wikidata.org/entity/> PREFIX rdfs: <http://www.w3.org/2000/01/rdf-schema#> PREFIX schema: <http://schema.org/> PREFIX wikibase: <http://wikiba.se/ontology#>'
get() { for i in 1 2 3; do curl -sS --fail -m 900 -A 'feed-cleanser-directory (github.com/aj-mushi/feed-cleanser)' -H 'Accept: text/tab-separated-values' --data-urlencode "query=$P $2" "$Q" -o "$1.tsv" && break || sleep 20; done; wc -lc "$1.tsv"; head -c 400 "$1.tsv"; echo; }
ANY='{ ?i wdt:P2003 ?h } UNION { ?i wdt:P7085 ?h } UNION { ?i wdt:P11892 ?h }'
get ig 'SELECT ?i ?h WHERE { ?i wdt:P2003 ?h }'
get tt 'SELECT ?i ?h WHERE { ?i wdt:P7085 ?h }'
get th 'SELECT ?i ?h WHERE { ?i wdt:P11892 ?h }'
get x 'SELECT ?i ?h WHERE { ?i wdt:P2002 ?h . ?i wikibase:sitelinks ?s . FILTER(?s > 2) }'
for p in P106 P31 P641 P452 P136 P101; do get $p "SELECT DISTINCT ?i ?v WHERE { $ANY ?i wdt:$p ?v }"; get $p-x "SELECT DISTINCT ?i ?v WHERE { ?i wdt:P2002 ?h . ?i wikibase:sitelinks ?s . FILTER(?s > 2) ?i wdt:$p ?v }"; done
for p in P106 P31 P641 P452 P136 P101; do get $p-names "SELECT DISTINCT ?v ?l WHERE { { $ANY } UNION { ?i wdt:P2002 ?h } ?i wdt:$p ?v . ?v rdfs:label ?l . FILTER(LANG(?l) = \"en\") }"; done
get names "SELECT DISTINCT ?i ?l ?s WHERE { { $ANY } UNION { ?i wdt:P2002 ?h . ?i wikibase:sitelinks ?q . FILTER(?q > 2) } ?i rdfs:label ?l . FILTER(LANG(?l) = \"en\") ?i wikibase:sitelinks ?s }"
get about "SELECT DISTINCT ?i ?d WHERE { { $ANY } UNION { ?i wdt:P2002 ?h . ?i wikibase:sitelinks ?q . FILTER(?q > 2) } ?i schema:description ?d . FILTER(LANG(?d) = \"en\") }"
get gone "SELECT DISTINCT ?i WHERE { { $ANY } UNION { ?i wdt:P2002 ?h } ?i wdt:P570 ?w }"
get tz "SELECT DISTINCT ?i WHERE { $ANY { ?i wdt:P27 wd:Q924 } UNION { ?i wdt:P17 wd:Q924 } }"
gzip -9 *.tsv; ls -la
