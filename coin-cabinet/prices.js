// Market prices by condition, in US dollars. One entry per coin id in coins.js.
// grade: condition judged from the photos (G, VG, F, VF, XF, AU, UNC), already lowered for damage. why: the reason, in plain words.
// v: one row per date or mint that could be this coin: [years it covers, { grade: price }]. Leave a grade out when the source lists none.
//    The page uses the rows whose year is on the coin's label (or that the owner confirmed), and every row if none match.
// src, src2: [title, url]. note: anything that could change the price. To refresh, update the numbers and `checked`.
window.PRICES = (() => {
  const num = (id, t) => [`Numista: ${t}`, `https://en.numista.com/${id}`];
  const row = (y, s) => [y, Object.fromEntries(s.split(' ').map(p => { const [g, v] = p.split(':'); return [g, +v]; }))];
  const FACE = 'Worn ones trade at face value, so it is worth what it buys.';
  return {
    checked: '28 December 2026', inr: 92.87, rateDay: '24 December 2026', // Bank of Canada: 1.4339 CAD per USD, 0.01544 CAD per INR
    coins: {
      'eic-quarter-anna': { grade: 'F', why: 'Arms and wreath are clear, but the ribbon and date are worn.', src: num(4849, '¼ anna 1835'), src2: num(22397, '¼ anna 1858'),
        v: [row('1835', 'G:.53 VG:1.3 F:1.8 VF:3.2 XF:3.5 AU:6.8 UNC:25'), row('1857 1858', 'G:1.3 VG:1.3 F:1.9 VF:2.7 XF:6.1 AU:18 UNC:27'), row('1857 1858', 'G:2.4 VG:2.4 F:2.4 VF:3.2 XF:3.2')],
        note: 'No price is listed for 1857, so that date uses the 1858 prices.' },
      'edvii-quarter-anna': { grade: 'F', why: 'The portrait is complete but flat, and the surface is dark.', src: num(20320, '1903 type'), src2: num(1620, '1908 type'),
        v: [row('1903', 'VG:.48 F:.63 VF:1.6 XF:1.8 AU:17 UNC:140'), row('1908', 'G:.25 VG:.55 F:.55 VF:1.4 XF:1.5 AU:2.2 UNC:13')] },
      'edvii-1904': { grade: 'F', why: 'A bold profile with worn hair and a soft date.', src: num(20320, '¼ anna, Edward VII'), v: [row('1904', 'VG:.64 F:1.1 VF:1.3 XF:2.9 AU:4.5 UNC:13')] },
      'jp-5y-1964': { grade: 'F', why: 'The design is all there, under heavy dark toning and stains.', src: num(929, '5 yen'), v: [row('1964', 'VG:.13 F:.22 VF:.22 XF:.25 AU:.25 UNC:.51')] },
      'in-2p-1968': { grade: 'VG', why: 'Readable, but corroded all over.', src: num(1743, '2 paise'), v: [row('1968', 'G:.07 VG:.13 F:.14 VF:.44 XF:.44 AU:.72 UNC:.82')] },
      'in-20p-1968': { grade: 'VF', why: 'Good detail in the lions and lotus, with light wear.', src: num(1622, '20 paise, lotus'), v: [row('1968', 'F:.12 VF:.64 XF:.8 AU:1.1 UNC:1.1'), row('1968', 'VF:.81 XF:.81 AU:.83 UNC:.85')] },
      'in-20p-1969': { grade: 'F', why: 'Worn, with corrosion around the date.', src: num(1622, '20 paise, lotus'), v: [row('1969', 'G:.29 VG:.29 F:.29 VF:.29 XF:.4 AU:.4 UNC:.4')], note: 'Uses the Bombay price, by far the larger mintage. The mint mark is not readable.' },
      'us-quarter-1985': { grade: 'VF', why: 'Even, light wear from circulation.', src: num(55, 'Washington quarter'), v: [row('1985', 'G:.24 VG:.24 F:.26 VF:.26 XF:.3 AU:.35 UNC:.89')] },
      'in-5p-1987': { grade: 'F', why: 'Clear numerals, with wear on the lions and lettering.', src: num(6556, '5 paise'), v: [row('1987', 'VG:.31 F:.49 VF:.49 XF:.49 AU:.52 UNC:.8')] },
      'in-20p-1988': { grade: 'F', why: 'Clear design, dull and stained, with rim knocks.', src: num(1635, '20 paise'), v: [row('1988', 'G:.11 VG:.11 F:.41 VF:.44 XF:.44 AU:.44 UNC:.46')] },
      'in-10p-1989': { grade: 'VF', why: 'Light, even wear.', src: num(1607, '10 paise, steel'), v: [row('1989', 'VF:.16 XF:.46 AU:.49 UNC:.53')] },
      'in-50p-1995': { grade: 'F', why: 'The surface is rough and there is a pit above the date.', src: num(1606, '50 paise, Parliament House'), v: [row('1995', 'VF:.11 XF:.27 AU:.29')] },
      'in-25p-1999': { grade: 'F', why: 'The rhino is worn smooth in places.', src: num(1610, '25 paise, rhinoceros'), v: [row('1999', 'VF:.53 XF:.53')] },
      'ca-25c-2006': { grade: 'VG', why: 'The back is sharp, but the front is badly scraped and pitted.', src: num(325, 'Canada 25 cents'), v: [row('2006', 'G:.19 VG:.19 F:.19 VF:.19 XF:.26 AU:.26 UNC:1.1')] },
      'us-cent-2007': { grade: 'XF', why: 'Sharp detail, toned and lightly handled.', src: ['APMEX: Lincoln Memorial cents', 'https://learn.apmex.com/coin-values/lincoln-memorial-penny-value'],
        v: [row('2007', 'G:.01 VG:.01 F:.01 VF:.01 XF:.01 AU:.01 UNC:.4'), row('2001', 'G:.01 VG:.01 F:.01 VF:.01 XF:.01 AU:.01 UNC:1.2')], note: FACE },
      'ca-10c-2013': { grade: 'AU', why: 'Nearly full shine, with small marks.', src: num(377, 'Canada 10 cents'), v: [row('2013', 'F:.08 VF:.1 XF:.1 AU:.1 UNC:.55')] },
      'us-nickel-2021': { grade: 'AU', why: 'Bright, with light handling marks.', src: ['USA Coin Book: 2021-D nickel', 'https://www.usacoinbook.com/coins/6454/nickels/jefferson/2021-D/'], v: [row('2021', 'G:.05 VG:.05 F:.05 VF:.05 XF:.05 AU:.05 UNC:.3')], note: FACE },
      'us-cent-2022': { grade: 'XF', why: 'Good detail, with toning on the back.', src: ['APMEX: Lincoln shield cents', 'https://learn.apmex.com/coin-values/lincoln-shield-penny-value'], v: [row('2022', 'G:.01 VG:.01 F:.01 VF:.01 XF:.01 AU:.2 UNC:.2')], note: FACE },
      'us-dime-2022': { grade: 'AU', why: 'Bright and sharp, with light handling marks.', v: [row('2022', 'G:.1 VG:.1 F:.1 VF:.1 XF:.1 AU:.1')], note: 'This is its face value. I found no free published price for this date.' },
      'in-1r-2023': { grade: 'AU', why: 'Bright, with only light marks.', src: num(311194, '1 rupee, 75 years'), v: [row('2023', 'XF:.32 AU:.53 UNC:.53'), row('2023', 'VF:.01 XF:.01 AU:.01 UNC:.3'), row('2023', 'F:.1 VF:.1 XF:.1 AU:.24 UNC:.28'), row('2023', 'XF:.06 AU:.06 UNC:.45')], note: 'The range covers all four mints, because the mint mark is not readable.' },
      'maratha-paisa': { grade: 'F', why: 'Parts of the legend are bold, the rest is worn or off the edge.', src: num(45179, 'shivrai'), v: [row('', 'VF:6.6')],
        note: 'Only applies if it really is a shivrai, which is not confirmed. The one catalogue price is for a better coin. Indian dealers have asked ₹1,600 to ₹2,500 for identified pieces, so a proper identification matters here.' },
      'vic-quarter-anna-dark': { grade: 'G', why: 'Only the outline of the head is left, and the back is blank.', src: num(18310, 'QUEEN type'), src2: num(1615, 'EMPRESS type'), v: [row('', 'G:.21'), row('', 'G:.61'), row('', 'G:.49')], note: 'With no readable date, buyers would treat it as a filler coin. The range covers QUEEN and EMPRESS coins in this condition.' },
      'vic-quarter-anna-worn': { grade: 'G', why: 'Very worn, with most of the back gone.', src: num(1615, '¼ anna, Victoria'), v: [row('1886', 'VG:.95 F:1.1 VF:3.4'), row('1888', 'VF:4.3 XF:4.3'), row('1888', 'F:1.5'), row('1889', 'F:.84 VF:2.2 XF:5.1 AU:13 UNC:19')] },
      'vic-quarter-anna-1888': { grade: 'VG', why: 'The back is clear, but the portrait is flat and grainy.', src: num(1615, '¼ anna, Victoria'), v: [row('1888', 'VF:4.3 XF:4.3'), row('1888', 'F:1.5'), row('1889', 'F:.84 VF:2.2 XF:5.1 AU:13 UNC:19'), row('1886', 'VG:.95 F:1.1 VF:3.4')] },
      'vic-quarter-anna-1897': { grade: 'F', why: 'A bold portrait and a full date, with even wear.', src: num(1615, '¼ anna, Victoria'), v: [row('1897', 'G:.49 VG:.49 F:1 VF:1.9 XF:5 AU:5.7 UNC:19')] },
      'edvii-twelfth-anna': { grade: 'G', why: 'The portrait survives, but the back is corroded away.', src: num(11133, '1/12 anna, Edward VII'), v: [row('', 'VG:1.5 F:1.5 VF:2.4'), row('', 'VG:.73 F:1.6 VF:1.6 XF:3.2'), row('', 'VG:.92 F:1.3 VF:1.3 XF:1.7')], note: 'The listed prices are for coins with a readable date, so expect less.' },
      'gv-1a-1918': { grade: 'F', why: 'Good detail, lowered for the dark corrosion near the rim.', src: num(1614, '1 anna, George V'), v: [row('1918', 'G:.2 VG:.48 F:.84 VF:1.2 XF:1.7 AU:7.3 UNC:7.3')] },
      'gv-2a-1924': { grade: 'F', why: 'Very good detail, lowered for the black corrosion at the corners.', src: num(1300, '2 annas, George V'), v: [row('1924', 'VF:1.7'), row('1924', 'F:2.2 VF:2.2')], note: 'Bombay and Calcutta prices differ a little, and the mint mark is not readable.' },
      'gv-quarter-anna-1936': { grade: 'F', why: 'A crisp back, lowered for the rough portrait side.', src: num(1619, '¼ anna, George V'), v: [row('1936', 'G:.42 VG:.42 F:.93 VF:.95 XF:1.6 AU:1.9 UNC:1.9'), row('1936', 'G:.75 VG:.75 F:.75 VF:.75 XF:1.3 AU:1.9 UNC:3.8')] },
      'in-pice': { grade: 'VG', why: 'The lions are faint and the horse is almost gone.', src: num(1627, '1 pice'),
        v: ['1950 VG:.29 F:.29 VF:.29 XF:1 AU:1 UNC:1', '1950 VG:.06 F:.82 VF:.82 XF:.82 AU:.82 UNC:1.4', '1950 VG:.87 F:.87 VF:.87 XF:.87 AU:1', '1951 G:.31 VG:.31 F:.32 VF:.47 XF:.66 AU:.69 UNC:1.3', '1951 G:.14 VG:.14 F:.47 VF:.63 XF:.76 AU:.77', '1952 G:.1 VG:.11 F:.13 VF:.47 XF:1 AU:1.2 UNC:1.4', '1953 G:.15 VG:.15 F:.46 VF:.7 XF:.75 AU:1.1 UNC:1.4', '1953 G:.11 VG:.11 F:.3 VF:.56 XF:.73 AU:.83 UNC:1.1', '1954 F:.32 VF:.32 XF:.61 AU:.61 UNC:.73', '1954 G:.1 VG:.34 F:.58 VF:.66 XF:.69 AU:.89 UNC:1.4', '1955 VF:.48 XF:.62 AU:.89 UNC:1.6'].map(s => row('', s.slice(5))),
        note: 'The range covers every date from 1950 to 1955, apart from one rare Hyderabad 1953 variety.' },
      'in-10p-1970': { grade: 'VF', why: 'Clear design with light wear.', src: num(1623, '10 paise, brass'), v: [row('1970', 'VF:.21 XF:.27 AU:.48 UNC:.67')] },
      'in-10p-1984': { grade: 'F', why: 'Clear numerals, with scratches and a worn rim.', src: num(1630, '10 paise, aluminium'), v: [row('1984', 'VG:.2 F:.2 VF:.2 XF:.2 AU:.2 UNC:.38')] },
      'in-25p-1985': { grade: 'F', why: 'Sharp back, but the lions are worn and stained.', src: num(1633, '25 paise'), v: [row('1985', 'VG:.05 F:.13 VF:.26 XF:.26 AU:.26 UNC:.54')], note: 'Worth checking the mint mark. This price is for the Ottawa C. If it is a Bombay diamond instead, NGC’s guide lists about $10 in Very Fine, though Numista shows only $0.36.', src2: ['NGC: 25 paise KM 49.1', 'https://ngccoin.com/price-guide/world/india-republic-25-paise-km-49.1-1972-1988-cuid-1134115-duid-1592635'] },
      'in-20p-1986': { grade: 'F', why: 'All details show, with a grainy, worn surface.', src: num(1635, '20 paise'), v: [row('1986', 'G:.11 VG:.29 F:.29 VF:.29 XF:.29 AU:.29 UNC:.32')] },
      'us-quarter-1989': { grade: 'VF', why: 'Even wear with many small marks.', src: num(55, 'Washington quarter'), v: [row('1989', 'G:.24 VG:.24 F:.25 VF:.26 XF:.26 AU:.27 UNC:.93')] },
      'in-25p-rhino-2': { grade: 'F', why: 'Worn and stained, with an unclear date.', src: num(1610, '25 paise, rhinoceros'),
        v: [row('1990', 'VF:.11 XF:.46 AU:.46 UNC:.46'), row('1990', 'VF:.26 XF:.26'), row('1990', 'VF:.21 XF:.21 AU:.3 UNC:.49'), row('1990', 'VF:.18 XF:.31 AU:.31 UNC:.31'), row('1998', 'XF:.13'), row('1998', 'XF:.42'), row('1998', 'VF:.3 XF:.3 AU:.37 UNC:.53'), row('1998', 'VF:.32 XF:.42 AU:.5 UNC:1.1'), row('1999', 'VF:.48 XF:.5'), row('1999', 'VF:.53 XF:.53'), row('1999', 'VG:.06 F:.13 VF:.19 XF:.33 AU:.33 UNC:.91')] },
      'us-cent-2000': { grade: 'VG', why: 'The front is worn nearly smooth.', src: ['APMEX: Lincoln Memorial cents', 'https://learn.apmex.com/coin-values/lincoln-memorial-penny-value'], v: [row('2000', 'G:.01 VG:.01 F:.01 VF:.01 XF:.01 AU:.01 UNC:.4'), row('2000 2001', 'G:.01 VG:.01 F:.01 VF:.01 XF:.01 AU:.01 UNC:1.2')], note: FACE },
      'in-50p-2003': { grade: 'VF', why: 'Light wear, with a soft date.', src: num(1606, '50 paise, Parliament House'), v: [row('2003', 'VF:.01 XF:.15'), row('2002', 'G:.03 VG:.04 F:.05 VF:.1 XF:.13 AU:.13 UNC:.71'), row('2007', 'G:.01 VG:.01 F:.12 VF:.12 XF:.29 AU:.67 UNC:.67'), row('2007', 'VF:.01 XF:.15 AU:.2 UNC:.31')] },
      'in-10r-2011': { grade: 'VF', why: 'Clear design, with a tarnished ring.', src: num(24945, '10 rupees'), v: [row('2011', 'F:.12 VF:.47 XF:.47 AU:.94 UNC:.94'), row('2011', 'VG:.13 F:.25 VF:.67 XF:.67 AU:.67 UNC:.67'), row('2011', 'VF:.21 UNC:.75'), row('2011', 'F:.27 VF:.27 XF:.54 AU:.79 UNC:1.6')], note: 'The range covers all four mints. It is still legal tender for ₹10.' },
      'us-cent-2016': { grade: 'XF', why: 'Good detail, with spots and scratches.', src: ['APMEX: Lincoln shield cents', 'https://learn.apmex.com/coin-values/lincoln-shield-penny-value'], v: [row('2016', 'G:.01 VG:.01 F:.01 VF:.01 XF:.01 AU:.2 UNC:.2')], note: FACE },
      'us-quarter-2023': { grade: 'AU', why: 'Sharp, with light handling marks.', src: num(349991, 'Edith Kanakaʻole quarter'), v: [row('2023', 'F:.25 VF:.3 XF:.67 AU:.67 UNC:1.2')] },
    },
  };
})();
