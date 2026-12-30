-- SỔ SƯU TẦM · gắn thẻ vào cầu thủ / đội hình để tăng OVR (người dùng 2026-12-30).
--   Thẻ riêng (lá về một người): gắn cho đúng cầu thủ đó, mọi mùa thẻ; mỗi cầu thủ 1 thẻ riêng.
--   Thẻ chung (sân vận động, áo đấu, đội, đội tuyển, huấn luyện viên): mỗi đội hình A / B / C 1 thẻ, cộng cho cầu thủ ĐÁ CHÍNH thuộc CLB / đội tuyển đó.
--   Common +0,5 · Uncommon +1 · Rare +1,5 · Epic +2 · Legendary +2,5 · Secret +3; cộng dồn tối đa +5 mỗi cầu thủ.
--   Gắn không mất lá, tháo ra được; một lá chỉ gắn một chỗ (gắn chỗ khác thì tự rời chỗ cũ).
-- Vào OVR đội của GLXH + GLXH 2.0 (OVR đội tính cả phần lẻ 0,5; OVR từng cầu thủ làm tròn). Sổ chưa mở thì không ai được cộng (trừ admin).
-- Chạy sau 202612300005_fco_album_catalog.sql và các file GLXH đang dùng. Chạy lại được. Không cần Đồng bộ dữ liệu.
-- Bảng lá nào hợp ai: scripts/album-fit.mjs.
begin;
alter table public.fco_album_cards add column if not exists fit text[];
update public.fco_album_cards a set fit = m.fit
  from (select c.id, (select array_agg(t.x order by t.o) from jsonb_array_elements_text(j.value) with ordinality t(x, o)) as fit
    from public.fco_album_cards c left join jsonb_each($fit${
  "101":["n:Uruguay"],
  "102":["n:Ý"],
  "103":["n:Đức"],
  "104":["n:Anh"],
  "105":["n:Pháp"],
  "106":["n:Tây Ban Nha"],
  "107":["n:Brazil"],
  "108":["n:Argentina"],
  "109":["n:Ý"],
  "110":["n:Đức"],
  "111":["n:Uruguay"],
  "112":["n:Pháp"],
  "113":["n:Brazil"],
  "114":["n:Argentina"],
  "115":["n:Argentina"],
  "202":["p:H. Kane|Anh"],
  "203":["p:O. Dembélé|Pháp"],
  "204":["p:Rodri|Tây Ban Nha"],
  "205":["p:K. Benzema|Pháp"],
  "206":["p:M. Owen|Anh"],
  "207":["p:P. Rossi|Ý"],
  "208":["p:L. Matthäus|Đức"],
  "209":["p:L. Modrić|Croatia"],
  "210":["p:P. Nedvěd|Séc"],
  "211":["p:L. Messi|Argentina"],
  "212":["p:Kaká|Brazil"],
  "213":["p:J. Cruyff|Hà Lan"],
  "214":["p:Cristiano Ronaldo|Bồ Đào Nha"],
  "215":["p:M. van Basten|Hà Lan"],
  "301":["c:Celtic"],
  "302":["c:Aston Villa"],
  "303":["c:Nottingham Forest"],
  "304":["c:Manchester Xanh"],
  "305":["c:PSV"],
  "306":["c:Paris"],
  "307":["c:Marseille"],
  "308":["c:Ajax"],
  "309":["c:Porto"],
  "310":["c:Chelsea"],
  "311":["c:Liverpool"],
  "312":["c:Inter"],
  "313":["c:Manchester Đỏ"],
  "314":["c:Barcelona"],
  "315":["c:Madrid"],
  "401":["c:Ajax","c:Feyenoord"],
  "402":["c:Benfica","c:Porto"],
  "403":["c:Olympiacos","c:Panathinaikos"],
  "404":["c:Galatasaray","c:Fenerbahçe"],
  "405":["c:Flamengo"],
  "406":["c:Celtic"],
  "407":["c:Arsenal","c:Tottenham"],
  "408":["c:Bayern","c:Dortmund"],
  "409":["c:Manchester Xanh","c:Manchester Đỏ"],
  "410":["c:Juventus","c:Torino","c:Inter"],
  "411":["c:Milano","c:Inter"],
  "412":["c:Liverpool","c:Manchester Đỏ"],
  "413":["c:Boca Juniors","c:River Plate"],
  "414":["c:Madrid","c:Atlético"],
  "415":["c:Barcelona","c:Madrid"],
  "501":["c:Celtic"],
  "502":["c:Marseille"],
  "503":["c:Paris"],
  "504":["c:Ajax"],
  "505":["c:Bayern"],
  "506":["c:River Plate"],
  "507":["c:Boca Juniors"],
  "508":["c:Dortmund"],
  "509":["c:Milano","c:Inter"],
  "510":["c:Manchester Đỏ"],
  "511":["n:Anh"],
  "512":["c:Liverpool"],
  "513":["n:Brazil","c:Flamengo"],
  "514":["c:Barcelona"],
  "515":["c:Madrid"],
  "601":["p:J. Campos|Mexico"],
  "603":["p:David Raya|Tây Ban Nha"],
  "604":["p:Unai Simón|Tây Ban Nha"],
  "605":["p:Dida|Brazil"],
  "607":["p:P. Čech|Séc"],
  "608":["p:E. van der Sar|Hà Lan"],
  "609":["p:T. Courtois|Bỉ"],
  "610":["p:O. Kahn|Đức"],
  "611":["p:M. Neuer|Đức"],
  "612":["p:Casillas|Tây Ban Nha"],
  "613":["p:P. Schmeichel|Đan Mạch"],
  "614":["p:G. Buffon|Ý"],
  "615":["p:L. Yashin|Nga"],
  "701":["p:Pau Cubarsí|Tây Ban Nha"],
  "702":["p:J. Stam|Hà Lan"],
  "703":["p:A. Hakimi|Ma-rốc"],
  "704":["p:Nuno Mendes|Bồ Đào Nha"],
  "705":["p:N. Vidić|Serbia"],
  "706":["p:S. Campbell|Anh"],
  "707":["p:G. Chiellini|Ý"],
  "708":["p:A. Nesta|Ý"],
  "709":["p:J. Terry|Anh"],
  "710":["p:C. Puyol|Tây Ban Nha"],
  "711":["p:Sergio Ramos|Tây Ban Nha"],
  "712":["p:F. Cannavaro|Ý"],
  "713":["p:F. Baresi|Ý"],
  "714":["p:F. Beckenbauer|Đức"],
  "715":["p:P. Maldini|Ý"],
  "801":["p:Rodri|Tây Ban Nha"],
  "802":["p:Vitinha|Bồ Đào Nha"],
  "803":["p:Rui Costa|Bồ Đào Nha"],
  "804":["p:Deco|Bồ Đào Nha"],
  "805":["p:J. Bellingham|Anh"],
  "806":["p:Xabi Alonso|Tây Ban Nha"],
  "807":["p:C. Seedorf|Hà Lan"],
  "808":["p:A. Pirlo|Ý"],
  "809":["p:L. Modrić|Croatia"],
  "810":["p:T. Kroos|Đức"],
  "811":["p:Iniesta|Tây Ban Nha"],
  "812":["p:Xavi|Tây Ban Nha"],
  "813":["p:K. De Bruyne|Bỉ"],
  "815":["p:Z. Zidane|Pháp"],
  "901":["p:E. Haaland|Na Uy"],
  "902":["p:K. Mbappé|Pháp"],
  "903":["p:D. Trezeguet|Pháp"],
  "904":["p:M. Gómez|Đức"],
  "905":["p:E. Cavani|Uruguay"],
  "906":["p:M. Klose|Đức"],
  "907":["p:R. van Nistelrooy|Hà Lan"],
  "908":["p:D. Drogba|Bờ Biển Ngà"],
  "909":["p:H. Kane|Anh"],
  "910":["p:R. Lewandowski|Ba Lan"],
  "911":["p:Romário|Brazil"],
  "912":["p:Ferenc Puskás|Hungary"],
  "913":["p:T. Henry|Pháp"],
  "914":["p:Cristiano Ronaldo|Bồ Đào Nha"],
  "915":["p:G. Müller|Đức"],
  "1002":["p:P. Aimar|Argentina"],
  "1003":["p:K. Kvaratskhelia|Georgia"],
  "1004":["p:Isco|Tây Ban Nha"],
  "1005":["p:Quaresma|Bồ Đào Nha"],
  "1007":["p:Lamine Yamal|Tây Ban Nha"],
  "1008":["p:Rivaldo|Brazil"],
  "1009":["p:Á. Di María|Argentina"],
  "1010":["p:Riquelme|Argentina"],
  "1011":["p:Neymar Jr|Brazil"],
  "1012":["p:R. Baggio|Ý"],
  "1013":["p:G. Best|Bắc Ireland"],
  "1014":["p:L. Messi|Argentina"],
  "1015":["p:Ronaldinho|Brazil"],
  "1101":["p:T. Walcott|Anh"],
  "1103":["p:Jesús Navas|Tây Ban Nha"],
  "1104":["p:A. Hakimi|Ma-rốc"],
  "1107":["p:A. Robben|Hà Lan"],
  "1108":["p:S. Mané|Senegal"],
  "1109":["p:A. Davies|Canada"],
  "1110":["p:Vini Jr.|Brazil"],
  "1111":["p:M. Salah|Ai Cập"],
  "1112":["p:G. Bale|Wales"],
  "1113":["p:T. Henry|Pháp"],
  "1114":["p:Ronaldo|Brazil"],
  "1115":["p:K. Mbappé|Pháp"],
  "1205":["p:H. Çalhanoğlu|Thổ Nhĩ Kỳ"],
  "1207":["p:J. Ward-Prowse|Anh"],
  "1208":["p:A. Del Piero|Ý"],
  "1209":["p:A. Pirlo|Ý"],
  "1211":["p:D. Beckham|Anh"],
  "1212":["p:Roberto Carlos|Brazil"],
  "1213":["p:L. Messi|Argentina"],
  "1214":["p:Zico|Brazil"],
  "1301":["p:J. Zanetti|Argentina"],
  "1302":["p:A. Hakimi|Ma-rốc"],
  "1303":["p:V. Kompany|Bỉ"],
  "1304":["p:J. Terry|Anh"],
  "1305":["p:R. Keane|Ireland"],
  "1307":["p:D. Drogba|Bờ Biển Ngà"],
  "1308":["p:F. Totti|Ý"],
  "1309":["p:S. Gerrard|Anh"],
  "1310":["p:Casillas|Tây Ban Nha"],
  "1311":["p:C. Puyol|Tây Ban Nha"],
  "1312":["p:Sergio Ramos|Tây Ban Nha"],
  "1313":["p:F. Baresi|Ý"],
  "1314":["p:F. Beckenbauer|Đức"],
  "1315":["p:P. Maldini|Ý"],
  "1401":["p:L. King|Anh"],
  "1403":["p:G. Neville|Anh"],
  "1404":["p:J. Carragher|Anh"],
  "1408":["p:P. Scholes|Anh"],
  "1409":["p:C. Puyol|Tây Ban Nha"],
  "1411":["p:R. Giggs|Wales"],
  "1412":["p:L. Yashin|Nga"],
  "1413":["p:F. Baresi|Ý"],
  "1414":["p:F. Totti|Ý"],
  "1415":["p:P. Maldini|Ý"],
  "1502":["p:Vitinha|Bồ Đào Nha","p:João Neves|Bồ Đào Nha"],
  "1503":["p:A. Shearer|Anh"],
  "1504":["p:R. Keane|Ireland","p:P. Scholes|Anh"],
  "1505":["p:A. Del Piero|Ý","p:D. Trezeguet|Pháp"],
  "1506":["p:Rivaldo|Brazil","p:P. Kluivert|Hà Lan"],
  "1507":["p:D. Drogba|Bờ Biển Ngà","p:F. Lampard|Anh"],
  "1508":["p:A. Robben|Hà Lan","p:F. Ribéry|Pháp"],
  "1509":["p:Kaká|Brazil","p:A. Shevchenko|Ukraine"],
  "1510":["p:W. Rooney|Anh","p:Cristiano Ronaldo|Bồ Đào Nha"],
  "1511":["p:M. Salah|Ai Cập","p:S. Mané|Senegal"],
  "1512":["p:Xavi|Tây Ban Nha","p:Iniesta|Tây Ban Nha"],
  "1513":["p:D. Bergkamp|Hà Lan","p:T. Henry|Pháp"],
  "1514":["p:Ronaldo|Brazil","p:Roberto Carlos|Brazil"],
  "1515":["p:L. Messi|Argentina","p:L. Suárez|Uruguay"],
  "1601":["p:O. Dembélé|Pháp","p:D. Doué|Pháp","p:K. Kvaratskhelia|Georgia"],
  "1602":["p:E. Džeko|Bosnia và Herzegovina","p:S. Agüero|Argentina","p:David Silva|Tây Ban Nha"],
  "1603":["p:M. Özil|Đức","p:A. Sánchez|Chile","p:O. Giroud|Pháp"],
  "1604":["p:Pedro|Tây Ban Nha","p:D. Villa|Tây Ban Nha","p:L. Messi|Argentina"],
  "1605":["p:Kaká|Brazil","p:A. Pirlo|Ý","p:C. Seedorf|Hà Lan"],
  "1606":["p:S. Gerrard|Anh","p:Xabi Alonso|Tây Ban Nha","p:J. Mascherano|Argentina"],
  "1607":["p:Sergio Busquets|Tây Ban Nha","p:Xavi|Tây Ban Nha","p:Iniesta|Tây Ban Nha"],
  "1608":["p:Rivaldo|Brazil","p:Ronaldo|Brazil","p:Ronaldinho|Brazil"],
  "1609":["p:G. Best|Bắc Ireland","p:B. Charlton|Anh"],
  "1610":["p:Cristiano Ronaldo|Bồ Đào Nha","p:K. Benzema|Pháp","p:G. Bale|Wales"],
  "1611":["p:M. Salah|Ai Cập","p:Roberto Firmino|Brazil","p:S. Mané|Senegal"],
  "1612":["p:T. Müller|Đức","p:F. Ribéry|Pháp","p:A. Robben|Hà Lan"],
  "1613":["p:M. van Basten|Hà Lan","p:R. Gullit|Hà Lan","p:F. Rijkaard|Hà Lan"],
  "1614":["p:L. Messi|Argentina","p:L. Suárez|Uruguay","p:Neymar Jr|Brazil"],
  "1615":["p:L. Modrić|Croatia","p:Casemiro|Brazil","p:T. Kroos|Đức"],
  "1701":["p:D. Beckham|Anh"],
  "1702":["p:M. van Basten|Hà Lan"],
  "1703":["p:Ferran Torres|Tây Ban Nha"],
  "1704":["p:Roberto Carlos|Brazil"],
  "1705":["p:Z. Zidane|Pháp"],
  "1706":["p:D. Bergkamp|Hà Lan"],
  "1707":["p:W. Rooney|Anh"],
  "1708":["p:G. Bale|Wales"],
  "1709":["p:Sergio Ramos|Tây Ban Nha"],
  "1710":["p:D. Drogba|Bờ Biển Ngà"],
  "1711":["p:D. Maradona|Argentina"],
  "1712":["p:Iniesta|Tây Ban Nha"],
  "1713":["p:L. Messi|Argentina"],
  "1714":["p:Cristiano Ronaldo|Bồ Đào Nha"],
  "1715":["p:L. Messi|Argentina"],
  "1801":["c:Deportivo","c:Milano"],
  "1802":["c:Roma","c:Barcelona"],
  "1803":["c:Tottenham","c:Ajax"],
  "1804":["c:Manchester Đỏ","c:Paris"],
  "1805":["c:Liverpool","c:Dortmund"],
  "1806":["c:Barcelona","c:Paris"],
  "1807":["c:Leverkusen","c:Roma"],
  "1808":["c:Chelsea","c:Napoli"],
  "1809":["c:Bayern","c:Juventus","c:Torino"],
  "1810":["c:Madrid","c:Wolfsburg"],
  "1811":["c:Liverpool","c:Barcelona"],
  "1812":["c:Manchester Đỏ","c:Bayern"],
  "1813":["c:Madrid","c:Manchester Xanh"],
  "1814":["c:Manchester Xanh"],
  "1815":["c:Liverpool"],
  "1902":["c:Benfica"],
  "1903":["c:Porto"],
  "1905":["c:Celtic"],
  "1907":["c:Juventus","c:Torino"],
  "1908":["c:Ajax"],
  "1910":["c:Milano"],
  "1911":["c:Bayern"],
  "1912":["c:Barcelona"],
  "1913":["c:Madrid"],
  "1914":["c:Leverkusen"],
  "1915":["c:Arsenal"],
  "2002":["p:D. Kuyt|Hà Lan"],
  "2003":["p:H. Larsson|Thụy Điển"],
  "2005":["p:D. Milito|Argentina"],
  "2007":["p:W. Rooney|Anh"],
  "2008":["p:S. Agüero|Argentina"],
  "2009":["p:S. Gerrard|Anh"],
  "2010":["p:I. Rush|Wales"],
  "2011":["p:T. Henry|Pháp"],
  "2012":["p:F. Totti|Ý"],
  "2013":["p:Sergio Ramos|Tây Ban Nha"],
  "2014":["p:Cristiano Ronaldo|Bồ Đào Nha"],
  "2015":["p:L. Messi|Argentina"],
  "2101":["c:Dortmund","c:Bayern"],
  "2102":["c:Juventus","c:Torino","n:Ý"],
  "2103":["c:Madrid","n:Tây Ban Nha"],
  "2104":["c:Bayern","c:Madrid"],
  "2105":["c:Milano","c:Madrid","c:Roma"],
  "2106":["n:Tây Ban Nha"],
  "2107":["c:Arsenal"],
  "2108":["c:Paris","c:Barcelona"],
  "2109":["c:Atlético"],
  "2110":["c:Liverpool","c:Dortmund"],
  "2111":["c:Madrid","c:Milano"],
  "2112":["c:Porto","c:Chelsea","c:Inter","c:Madrid"],
  "2113":["c:Barcelona","c:Ajax"],
  "2114":["c:Barcelona","c:Manchester Xanh","c:Bayern"],
  "2115":["c:Manchester Đỏ"],
  "2201":["p:M. Owen|Anh"],
  "2202":["p:P. Kluivert|Hà Lan"],
  "2203":["p:Cesc Fàbregas|Tây Ban Nha"],
  "2204":["p:Pau Cubarsí|Tây Ban Nha"],
  "2205":["p:M. Götze|Đức"],
  "2206":["p:Y. Diomande|Bờ Biển Ngà"],
  "2208":["p:W. Rooney|Anh"],
  "2209":["p:Neymar Jr|Brazil"],
  "2210":["p:J. Bellingham|Anh"],
  "2211":["p:E. Haaland|Na Uy"],
  "2212":["p:Lamine Yamal|Tây Ban Nha"],
  "2213":["p:K. Mbappé|Pháp"],
  "2214":["p:L. Messi|Argentina"],
  "2215":["p:Pelé|Brazil"],
  "2301":["p:N. Kanu|Nigeria"],
  "2303":["p:A. Hakimi|Ma-rốc"],
  "2304":["p:Y. Bounou|Ma-rốc"],
  "2308":["p:M. Essien|Ghana"],
  "2309":["p:Y. Touré|Bờ Biển Ngà"],
  "2310":["p:R. Mahrez|Algeria"],
  "2311":["p:S. Mané|Senegal"],
  "2312":["p:M. Salah|Ai Cập"],
  "2313":["p:S. Eto'o|Cameroon"],
  "2314":["p:D. Drogba|Bờ Biển Ngà"],
  "2315":["p:G. Weah|Liberia"],
  "2405":["p:Lee Kang In|Hàn Quốc"],
  "2409":["p:H. Nakata|Nhật Bản"],
  "2410":["p:Kim Min Jae|Hàn Quốc"],
  "2412":["p:B. Cha|Hàn Quốc"],
  "2414":["p:Park Ji Sung|Hàn Quốc"],
  "2415":["p:Son Heung Min|Hàn Quốc","p:H. Son|Hàn Quốc"],
  "2501":["p:E. Francescoli|Uruguay"],
  "2504":["p:Vini Jr.|Brazil"],
  "2505":["p:Verón|Argentina"],
  "2506":["p:A. Sánchez|Chile"],
  "2507":["p:Á. Di María|Argentina"],
  "2508":["p:Riquelme|Argentina"],
  "2509":["p:L. Díaz|Colombia"],
  "2510":["p:L. Suárez|Uruguay"],
  "2511":["p:Neymar Jr|Brazil"],
  "2512":["p:Rivaldo|Brazil"],
  "2513":["p:Romário|Brazil"],
  "2514":["p:Ronaldinho|Brazil"],
  "2515":["p:D. Maradona|Argentina"],
  "2601":["p:D. Sturridge|Anh"],
  "2602":["p:T. Cahill|Úc"],
  "2606":["p:P. Crouch|Anh"],
  "2607":["p:M. Balotelli|Ý"],
  "2608":["p:K. Mbappé|Pháp"],
  "2609":["p:A. Griezmann|Pháp"],
  "2611":["p:W. Rooney|Anh"],
  "2612":["p:E. Haaland|Na Uy"],
  "2613":["p:T. Henry|Pháp"],
  "2614":["p:L. Messi|Argentina"],
  "2615":["p:Cristiano Ronaldo|Bồ Đào Nha"],
  "2701":["n:Đan Mạch"],
  "2702":["n:Nigeria"],
  "2703":["n:Croatia"],
  "2704":["n:Nhật Bản"],
  "2705":["n:Đức"],
  "2706":["n:Hà Lan"],
  "2707":["c:Milano"],
  "2708":["c:Manchester Đỏ"],
  "2709":["c:Liverpool"],
  "2710":["c:Arsenal"],
  "2711":["c:Barcelona"],
  "2712":["c:Inter"],
  "2713":["n:Brazil"],
  "2714":["n:Argentina"],
  "2715":["n:Argentina"],
  "2801":["p:G. Buffon|Ý"],
  "2802":["p:Cafu|Brazil"],
  "2803":["p:P. Maldini|Ý"],
  "2804":["p:Sergio Ramos|Tây Ban Nha"],
  "2805":["p:F. Cannavaro|Ý"],
  "2806":["p:Xavi|Tây Ban Nha"],
  "2807":["p:Raúl|Tây Ban Nha"],
  "2808":["p:F. Lampard|Anh"],
  "2809":["p:A. Shearer|Anh"],
  "2810":["p:R. Giggs|Wales"],
  "2811":["p:J. Cruyff|Hà Lan"],
  "2812":["p:T. Henry|Pháp"],
  "2813":["p:A. Pirlo|Ý"],
  "2814":["p:Cristiano Ronaldo|Bồ Đào Nha"],
  "2815":["p:L. Messi|Argentina"],
  "2902":["p:P. Aimar|Argentina"],
  "2905":["p:Joaquín|Tây Ban Nha"],
  "2911":["p:Quaresma|Bồ Đào Nha"],
  "2912":["p:Rui Costa|Bồ Đào Nha"],
  "2914":["p:Adriano|Brazil"],
  "3002":["p:B. Charlton|Anh"],
  "3003":["p:Eusébio|Bồ Đào Nha"],
  "3004":["p:Garrincha|Brazil"],
  "3007":["p:L. Yashin|Nga"],
  "3008":["p:G. Müller|Đức"],
  "3009":["p:Romário|Brazil"],
  "3010":["p:G. Best|Bắc Ireland"],
  "3012":["p:Ferenc Puskás|Hungary"],
  "3013":["p:J. Cruyff|Hà Lan"],
  "3014":["p:F. Beckenbauer|Đức"],
  "3015":["p:Z. Zidane|Pháp"],
  "3201":["p:Đặng Văn Lâm|Việt Nam"],
  "3202":["p:Đỗ Duy Mạnh|Việt Nam"],
  "3203":["p:Phạm Xuân Mạnh|Việt Nam"],
  "3204":["p:Nguyễn Thành Chung|Việt Nam"],
  "3205":["p:Nguyễn Hai Long|Việt Nam"],
  "3206":["p:Nguyễn Đình Bắc|Việt Nam"],
  "3207":["p:Đỗ Hùng Dũng|Việt Nam"],
  "3208":["p:Nguyễn Tiến Linh|Việt Nam"],
  "3209":["p:Nguyễn Xuân Son|Việt Nam"],
  "3210":["p:Phạm Thành Lương|Việt Nam"],
  "3211":["p:Nguyễn Hoàng Đức|Việt Nam"],
  "3212":["p:Lê Huỳnh Đức|Việt Nam"],
  "3213":["p:Nguyễn Hồng Sơn|Việt Nam"],
  "3214":["p:Nguyễn Quang Hải|Việt Nam"],
  "3215":["p:Lê Công Vinh|Việt Nam"]
}$fit$::jsonb) j on j.key = c.id::text) m
  where m.id = a.id and a.fit is distinct from m.fit;
update public.fco_album_config set rules = rules || '{"gear":{"ovr":[0.5,1,1.5,2,2.5,3],"max":5}}'::jsonb where id = 1 and not rules ? 'gear';

create table if not exists public.fco_album_attach (
  user_id uuid not null references auth.users(id) on delete cascade,
  card_id integer not null references public.fco_album_cards(id) on delete cascade,
  slot text not null,  -- 'uid:<mã thẻ trong kho>' = thẻ riêng, 'set:0|1|2' = thẻ chung của đội hình A / B / C
  at timestamptz not null default now(),
  primary key (user_id, card_id),
  unique (user_id, slot)
);
alter table public.fco_album_attach enable row level security;
revoke all on public.fco_album_attach from public, anon, authenticated;

-- Lá này hợp với ai. Lá Secret không có bảng riêng ở đây: lấy theo lá thường của cùng người.
create or replace function public.fco_album_fit(p_card integer) returns text[]
language sql stable security definer set search_path = '' as $$
  select case when a.rarity < 6 then a.fit else coalesce(a.fit, (select b.fit from public.fco_album_cards b
    where b.rarity < 6 and b.name = split_part(a.note, ' – ', 2) and b.fit[1] like 'p:%' order by b.id limit 1)) end
  from public.fco_album_cards a where a.id = p_card
$$;
revoke all on function public.fco_album_fit(integer) from public, anon, authenticated;

create or replace function public.fco_album_fits(p_fit text[], p_name text, p_nation text, p_clubs text[]) returns boolean
language sql immutable set search_path = '' as $$
  select coalesce('p:' || p_name || '|' || coalesce(p_nation, '') = any(p_fit) or 'n:' || p_nation = any(p_fit)
    or exists (select 1 from unnest(p_clubs) c where 'c:' || c = any(p_fit)), false)
$$;
revoke all on function public.fco_album_fits(text[], text, text, text[]) from public, anon, authenticated;

-- Phần OVR cộng thêm cho từng cầu thủ đá chính (đúng thứ tự p_uids), giữ phần lẻ.
create or replace function public.fco_album_gear_bonus(p_uid uuid, p_data jsonb, p_uids text[], p_set integer) returns numeric[]
language sql stable security definer set search_path = '' as $$
  with r as (select c.rules->'gear' as g from public.fco_album_config c
      where c.id = 1 and (c.open or exists (select 1 from public.fco_admins a where a.user_id = p_uid))),
  on_ as materialized (select t.slot, public.fco_album_fit(t.card_id) as fit, (r.g->'ovr'->>(c.rarity - 1))::numeric as v
      from r, public.fco_album_attach t join public.fco_album_cards c on c.id = t.card_id
        join public.fco_album_owned w on w.user_id = t.user_id and w.card_id = t.card_id and w.n > 0
      where t.user_id = p_uid and (t.slot = 'set:' || p_set or t.slot in (select 'uid:' || u from unnest(p_uids) u)))
  select array_agg(case when exists (select 1 from on_) then least((select (g->>'max')::numeric from r), coalesce((select sum(o.v) from on_ o
      where (o.slot = 'uid:' || u.uid or o.slot like 'set:%') and public.fco_album_fits(o.fit, p.name, p.nation, p.clubs)), 0)) else 0 end order by u.o)
    from unnest(p_uids) with ordinality u(uid, o)
      left join public.fco_cat_players p on p.id = (public.fco_inv_card(p_data, u.uid)->>'playerId')::integer
$$;
revoke all on function public.fco_album_gear_bonus(uuid, jsonb, text[], integer) from public, anon, authenticated;

-- Những lá đang gắn (bỏ lá gắn vào thẻ đã bán / đã dùng làm phôi).
create or replace function public.fco_album_gear_of(p_uid uuid) returns jsonb
language sql stable security definer set search_path = '' as $$
  with d as (select s.data from public.fco_game_saves s where s.user_id = p_uid),
  have as (select 'uid:' || (c->>'uid') as slot from d, jsonb_array_elements(case when jsonb_typeof(d.data->'cards') = 'array' then d.data->'cards' else '[]'::jsonb end) c)
  select jsonb_build_object('max', (c.rules->'gear'->>'max')::numeric, 'ovr', c.rules->'gear'->'ovr', 'on', coalesce((
    select jsonb_agg(jsonb_strip_nulls(jsonb_build_object('card', a.id, 'name', a.name, 'ovr', (c.rules->'gear'->'ovr'->>(a.rarity - 1))::numeric, 'fit', public.fco_album_fit(a.id),
        'uid', case when t.slot like 'uid:%' then substr(t.slot, 5) end, 'set', case when t.slot like 'set:%' then substr(t.slot, 5)::integer end)) order by t.at, a.id)
      from public.fco_album_attach t join public.fco_album_cards a on a.id = t.card_id
        join public.fco_album_owned w on w.user_id = t.user_id and w.card_id = t.card_id and w.n > 0
      where t.user_id = p_uid and (t.slot like 'set:%' or t.slot in (select slot from have))), '[]'::jsonb))
  from public.fco_album_config c where c.id = 1
$$;
revoke all on function public.fco_album_gear_of(uuid) from public, anon, authenticated;

create or replace function public.fco_album_gear() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare uid uuid := public.fco_album_user();
begin return jsonb_build_object('gear', public.fco_album_gear_of(uid)); end;
$$;

-- p_uid = mã thẻ cầu thủ trong kho (thẻ riêng) HOẶC p_set = 0 / 1 / 2 (thẻ chung cho đội hình A / B / C).
create or replace function public.fco_album_attach(p_card integer, p_uid text default null, p_set integer default null) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare uid uuid := public.fco_album_user(); v_fit text[] := public.fco_album_fit(p_card); v_slot text; d jsonb; pl public.fco_cat_players; pid integer;
begin
  if p_card is null or (p_uid is null) = (p_set is null) or length(p_uid) > 80 or p_set not between 0 and 2 then raise exception 'FCO_ALBUM_BAD' using errcode = '22023'; end if;
  perform public.fco_album_lock(uid);
  if not exists (select 1 from public.fco_album_owned where user_id = uid and card_id = p_card and n > 0) then raise exception 'FCO_ALBUM_NO_CARD' using errcode = 'P0001'; end if;
  select data into d from public.fco_game_saves where user_id = uid;
  if p_uid is not null then
    pid := (public.fco_inv_card(d, p_uid)->>'playerId')::integer;
    select * into pl from public.fco_cat_players where id = pid;
    if pl.id is null then raise exception 'FCO_ALBUM_GEAR_PLAYER' using errcode = 'P0001'; end if;
    if v_fit is null or v_fit[1] not like 'p:%' or not public.fco_album_fits(v_fit, pl.name, pl.nation, '{}') then raise exception 'FCO_ALBUM_GEAR_FIT' using errcode = 'P0001'; end if;
    v_slot := 'uid:' || p_uid;
  else
    if v_fit is null or v_fit[1] like 'p:%' then raise exception 'FCO_ALBUM_GEAR_FIT' using errcode = 'P0001'; end if;
    v_slot := 'set:' || p_set;
  end if;
  delete from public.fco_album_attach t where t.user_id = uid and (t.slot = v_slot or t.card_id = p_card
    or (t.slot like 'uid:%' and public.fco_inv_card(d, substr(t.slot, 5)) is null));
  insert into public.fco_album_attach(user_id, card_id, slot) values (uid, p_card, v_slot);
  return jsonb_build_object('gear', public.fco_album_gear_of(uid));
end;
$$;

create or replace function public.fco_album_detach(p_card integer) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare uid uuid := public.fco_album_user();
begin
  perform public.fco_album_lock(uid);
  delete from public.fco_album_attach where user_id = uid and card_id = p_card;
  return jsonb_build_object('gear', public.fco_album_gear_of(uid));
end;
$$;
revoke all on function public.fco_album_gear(), public.fco_album_attach(integer, text, integer), public.fco_album_detach(integer) from public, anon;
grant execute on function public.fco_album_gear(), public.fco_album_attach(integer, text, integer), public.fco_album_detach(integer) to authenticated;

-- Vá ba hàm đang chạy: OVR đội mình, OVR đối thủ thật (theo phần cộng đã lưu ở trận gần nhất của họ) và danh sách lá trong sổ.
do $do$
declare
  fn text; def text; pair text[]; n integer;
  play constant text[][] := array[
    ['total integer := 0; wage_total', 'total numeric := 0; gear numeric[]; wage_total'],
    ['finals := public.fco_ranked_final_ovrs(items);',
      $q$finals := public.fco_ranked_final_ovrs(items);
  -- 202612300006: lá Sổ sưu tầm gắn vào cầu thủ / đội hình
  if finals is not null then
    gear := public.fco_album_gear_bonus(uid, d, array(select t.s->>'uid' from jsonb_array_elements(p_team->'slots') with ordinality t(s, o) order by t.o),
      case when coalesce(p_team->>'set', d->'lineups'->>'active') ~ '^[0-2]$' then coalesce(p_team->>'set', d->'lineups'->>'active')::integer end);
  end if;$q$],
    [$q$if finals is not null and round((s->>'ovr')::numeric) > claimed + 2 then$q$,
      $q$total := total + claimed + coalesce(gear[idx], 0); claimed := claimed + round(coalesce(gear[idx], 0))::integer;
    if finals is not null and round((s->>'ovr')::numeric) > claimed + 2 then$q$],
    [$q$'ovr', claimed,$q$, $q$'ovr', claimed, 'ab', coalesce(gear[idx], 0),$q$],
    ['total := total + claimed; my_traits', 'my_traits']
  ];
  opp constant text[][] := array[
    ['finals integer[]; total integer := 0;', 'finals integer[]; total numeric := 0; ab numeric;'],
    ['total := total + v;', $q$ab := case when finals[i] is not null and jsonb_typeof(s->'ab') = 'number' then least(5, greatest(0, (s->>'ab')::numeric)) else 0 end;  -- 202612300006
    if ab > 0 and not coalesce((select k.open from public.fco_album_config k where k.id = 1), false) then ab := 0; end if;
    total := total + v + ab; v := v + round(ab)::integer;$q$]
  ];
  view constant text[][] := array[
    [$q$'note', a.note)$q$, $q$'note', a.note, 'fit', case when a.rarity = 6 then public.fco_album_fit(a.id) else a.fit end)$q$]
  ];
  todo text[][];
begin
  foreach fn in array array['public.fco_ranked_play(jsonb)', 'public.fco_ranked_opp_eval(uuid,jsonb)', 'public.fco_album_view(uuid)'] loop
    def := pg_get_functiondef(fn::regprocedure);
    continue when position('202612300006' in def) > 0 or position('public.fco_album_fit(' in def) > 0;  -- đã vá
    todo := case when fn like '%ranked_play%' then play when fn like '%opp_eval%' then opp else view end;
    foreach pair slice 1 in array todo loop
      n := (length(def) - length(replace(def, pair[1], ''))) / length(pair[1]);
      if n <> 1 then raise exception '% khác bản mong đợi tại: % — chưa đổi gì.', fn, pair[1]; end if;
      def := replace(def, pair[1], pair[2]);
    end loop;
    execute def;
  end loop;
end $do$;
commit;
notify pgrst, 'reload schema';
