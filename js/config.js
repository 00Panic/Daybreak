export const DEFAULT_PROXY='https://manga.xdxdxdxd18889.workers.dev/?url='
export const PAGE_SIZE=24
export const API={
  manga:'https://api.mangadex.org', covers:'https://uploads.mangadex.org/covers',
  words:'https://randomapi.dev/api/words?count=1&minLength=5&maxLength=12',
  wordBackup:'https://random-word-api.herokuapp.com/word?number=15',
  dictionary:'https://api.dictionaryapi.dev/api/v2/entries/en/',
  bible:'https://bible-api.com', affirmation:'https://www.affirmations.dev/',
  quote:'https://quotesapi.prayushadhikari.com.np/api/quotes/random?category=motivation',
  filmSearch:'https://itunes.apple.com/search?media=movie&entity=movie&limit=25&term=',
  sports:'https://site.api.espn.com/apis/site/v2/sports/',
  news:'https://api.rss2json.com/v1/api.json?rss_url=',
  tech:'https://hn.algolia.com/api/v1/search?tags=front_page'
}
export const KEYS={
  app:'daybreak',shelf:'reader.library.v1',proxy:'READER_PROXY',mode:'reader.mode',saver:'reader.saver',
  sort:'reader.sort',tags:'daybreak.tags',tips:'rrHelp.',pack:'pack-studio-v1',images:'pack-studio-files'
}
export const LANGUAGES={en:'English',es:'Spanish','es-la':'Spanish (Latin America)',fr:'French','pt-br':'Portuguese (Brazil)',de:'German',it:'Italian',ja:'Japanese',id:'Indonesian'}
export const TRANSLATIONS={web:'World English Bible',kjv:'King James Version',bbe:'Bible in Basic English'}
export const PACK_SOURCES={
  scenery:{name:'Color studies',setEndpoint:'',cardDetailEndpoint:'',imageSuffix:''},
  local:{name:'Local images',setEndpoint:'',cardDetailEndpoint:'',imageSuffix:''},
  custom:{name:'Custom JSON',setEndpoint:'',cardDetailEndpoint:'',imageSuffix:''}
}
