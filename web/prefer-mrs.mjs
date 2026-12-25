const replacements={
  "https://raw.githubusercontent.com/Dushnilin/tachyon-lists/main/release/domains/ads_hagezi_ultimate.lst": {
    "url": "https://grimepro140-byte.github.io/tachyon-dat/geosite/ads_hagezi_ultimate.mrs",
    "behavior": "domain"
  },
  "https://raw.githubusercontent.com/Dushnilin/tachyon-lists/main/release/domains/android_ads_block.lst": {
    "url": "https://grimepro140-byte.github.io/tachyon-dat/geosite/android_ads_block.mrs",
    "behavior": "domain"
  },
  "https://raw.githubusercontent.com/Dushnilin/tachyon-lists/main/release/domains/win_spy.lst": {
    "url": "https://grimepro140-byte.github.io/tachyon-dat/geosite/win_spy.mrs",
    "behavior": "domain"
  },
  "https://raw.githubusercontent.com/Dushnilin/tachyon-lists/main/release/domains/xiaomi_smarttv_ads.lst": {
    "url": "https://grimepro140-byte.github.io/tachyon-dat/geosite/xiaomi_smarttv_ads.mrs",
    "behavior": "domain"
  },
  "https://raw.githubusercontent.com/Dushnilin/tachyon-lists/main/release/domains/gambling_block.lst": {
    "url": "https://grimepro140-byte.github.io/tachyon-dat/geosite/gambling_block.mrs",
    "behavior": "domain"
  },
  "https://raw.githubusercontent.com/Dushnilin/tachyon-lists/main/release/domains/phishing_malware_block.lst": {
    "url": "https://grimepro140-byte.github.io/tachyon-dat/geosite/phishing_malware_block.mrs",
    "behavior": "domain"
  },
  "https://raw.githubusercontent.com/Dushnilin/tachyon-lists/main/release/domains/telemetry_mobile_block.lst": {
    "url": "https://grimepro140-byte.github.io/tachyon-dat/geosite/telemetry_mobile_block.mrs",
    "behavior": "domain"
  },
  "https://raw.githubusercontent.com/Dushnilin/tachyon-lists/main/release/subnets/et_spamhaus_block.lst": {
    "url": "https://grimepro140-byte.github.io/tachyon-dat/geoip/et_spamhaus_block.mrs",
    "behavior": "ipcidr"
  },
  "https://raw.githubusercontent.com/Dushnilin/tachyon-lists/main/release/subnets/hagezi_tif_ip_block.lst": {
    "url": "https://grimepro140-byte.github.io/tachyon-dat/geoip/hagezi_tif_ip_block.mrs",
    "behavior": "ipcidr"
  },
  "https://raw.githubusercontent.com/Dushnilin/tachyon-lists/main/release/subnets/botnet_attackers_ip_block.lst": {
    "url": "https://grimepro140-byte.github.io/tachyon-dat/geoip/botnet_attackers_ip_block.mrs",
    "behavior": "ipcidr"
  }
}
export function preferMRS(c){
 let count=0
 for(const d of Object.values(c["rule-providers"]||{})){
  const next=Object.hasOwn(replacements,d.url)?replacements[d.url]:null
  if(!next||d.format!=="text"||d.behavior!==next.behavior)continue
  d.url=next.url
  d.format="mrs"
  if(d.path)d.path=d.path.replace(/\.[^/.]+$/,".mrs")
  count++
 }
 return count
}
