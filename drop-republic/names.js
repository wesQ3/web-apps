// What worlds are called, and by whom. Nobody has claimed a numbered star; a letter and two digits is a target.
const list = s => s.split(',').map(t => t.trim())

export const STARS = list(`Achernar, Acrux, Adhara, Albireo, Alcor, Alcyone, Aldebaran, Algieba, Algol, Alhena, Alioth, Alkaid, Almach, Alnair, Alnilam, Alnitak, Alphard, Alphecca, Alpheratz, Altair, Aludra, Ankaa, Antares, Arcturus, Atria, Avior, Bellatrix, Betelgeuse, Canopus, Capella, Caph, Castor, Deneb, Denebola, Diphda, Dubhe, Elnath, Eltanin, Enif, Fomalhaut, Gienah, Hadar, Hamal, Izar, Kochab, Markab, Megrez, Menkar, Merak, Merope, Miaplacidus, Mimosa, Mintaka, Mira, Mirach, Mirfak, Mizar, Naos, Nunki, Polaris, Pollux, Procyon, Rasalhague, Rastaban, Regulus, Rigel, Ruchbah, Sabik, Sadr, Saiph, Scheat, Schedar, Shaula, Sheratan, Sirius, Spica, Suhail, Tarazed, Thuban, Vega, Wezen, Zosma`)
export const TARGETS = list('Alpha, Bravo, Charlie, Delta, Echo, Foxtrot, Kilo, Lima, Oscar, Sierra, Tango, Victor, Whiskey, X-ray, Yankee, Zulu')

// The rebels name their worlds after the people they look up to.
export const HEROES = {
  // Suffragists and campaigners for civil rights.
  ballot: list('Ambedkar, Anthony, Baker, Bethune, Biko, Catt, Chavez, Davison, Douglass, Du Bois, Duleep Singh, Evers, Fawcett, Gouges, Grimke, Hamer, Ichikawa, King, Luisi, Luthuli, Lutz, Mandela, Milk, Mott, Naidu, Pankhurst, Parks, Qiu Jin, Randolph, Ransome-Kuti, Rustin, Shaarawi, Shafik, Sheppard, Sisulu, Sojourner, Stanton, Tambo, Terrell, Tubman, Wells, Wollstonecraft'),
  // Philosophers, the peaceable ones for preference.
  quiet: list('Addams, Al-Farabi, Arendt, Averroes, Avicenna, Boethius, Confucius, Democritus, Diogenes, Dogen, Emerson, Epicurus, Erasmus, Gandhi, Gargi, Heraclitus, Hume, Hypatia, Kant, Kierkegaard, Laozi, Leibniz, Mencius, Montaigne, Mozi, Nagarjuna, Nishida, Plotinus, Pythagoras, Rumi, Russell, Seneca, Shantideva, Socrates, Spinoza, Suttner, Tagore, Thoreau, Tolstoy, Weil, Wonhyo, Zeno, Zhuangzi'),
  // Punic colonies and the great trading ports.
  carthage: list('Aden, Amalfi, Antwerp, Bruges, Byblos, Calicut, Cambay, Gades, Genoa, Hadrumetum, Hippo, Hormuz, Kerkouane, Kilwa, Kition, Leptis, Lixus, Lubeck, Macau, Malacca, Motya, Muscat, Nora, Novgorod, Oea, Palmyra, Panormus, Petra, Quanzhou, Ragusa, Sabratha, Samarkand, Sidon, Sofala, Tharros, Timbuktu, Tyre, Utica, Venice, Zanzibar'),
}

// The Republic names its worlds after battles. Name, then where and when.
export const BATTLES = Object.fromEntries(`
Megiddo|Canaan, 1457 BC;Kadesh|Syria, 1274 BC;Muye|China, 1046 BC;Marathon|Greece, 490 BC;Thermopylae|Greece, 480 BC;Salamis|Greece, 480 BC;Plataea|Greece, 479 BC;Leuctra|Greece, 371 BC;Issus|Anatolia, 333 BC;Gaugamela|Mesopotamia, 331 BC;Hydaspes|Punjab, 326 BC
Kalinga|India, 261 BC;Changping|China, 260 BC;Trasimene|Italy, 217 BC;Cannae|Italy, 216 BC;Julu|China, 207 BC;Gaixia|China, 202 BC;Zama|North Africa, 202 BC;Carrhae|Mesopotamia, 53 BC;Alesia|Gaul, 52 BC;Rubicon|Italy, 49 BC;Pharsalus|Greece, 48 BC;Actium|Greece, 31 BC
Teutoburg|Germania, AD 9;Guandu|China, 200;Red Cliffs|China, 208;Adrianople|Thrace, 378;Fei River|China, 383;Yarmouk|Syria, 636;Tours|France, 732;Talas|Central Asia, 751;Lechfeld|Bavaria, 955;Hastings|England, 1066;Manzikert|Anatolia, 1071;Hattin|Galilee, 1187;Arsuf|The Levant, 1191;Tarain|India, 1192
Las Navas|Spain, 1212;Bouvines|France, 1214;Kalka River|The steppe, 1223;Kirina|West Africa, 1235;Ain Jalut|Galilee, 1260;Ngasaunggyan|Burma, 1277;Bach Dang|Vietnam, 1288;Stirling Bridge|Scotland, 1297;Bannockburn|Scotland, 1314;Crecy|France, 1346;Lake Poyang|China, 1363;Kulikovo|Russia, 1380
Grunwald|Prussia, 1410;Agincourt|France, 1415;Orleans|France, 1429;Varna|Bulgaria, 1444;Bosworth|England, 1485;Chaldiran|Persia, 1514;Otumba|Mexico, 1520;Mactan|Philippines, 1521;Tenochtitlan|Mexico, 1521;Panipat|India, 1526;Mohacs|Hungary, 1526;Okehazama|Japan, 1560;Lepanto|Greece, 1571;Nagashino|Japan, 1575
Gravelines|English Channel, 1588;Tondibi|Songhai Empire, 1591;Hansando|Korea, 1592;Haengju|Korea, 1593;Myeongnyang|Korea, 1597;Sekigahara|Japan, 1600;White Mountain|Bohemia, 1620;Breitenfeld|Saxony, 1631;Rocroi|France, 1643;Marston Moor|England, 1644;Naseby|England, 1645;Saraighat|Assam, 1671;Blenheim|Bavaria, 1704;Poltava|Ukraine, 1709
Karnal|India, 1739;Culloden|Scotland, 1746;Plassey|Bengal, 1757;Leuthen|Silesia, 1757;Quebec|Canada, 1759;Ticonderoga|New York, 1775;Bunker Hill|Massachusetts, 1775;Saratoga|New York, 1777;Yorktown|Virginia, 1781;Valmy|France, 1792;Marengo|Italy, 1800;Vertieres|Haiti, 1803;Trafalgar|Off Spain, 1805;Austerlitz|Moravia, 1805
Jena|Thuringia, 1806;Borodino|Russia, 1812;Leipzig|Saxony, 1813;Waterloo|Belgium, 1815;Chacabuco|Chile, 1817;Maipu|Chile, 1818;Boyaca|Colombia, 1819;Carabobo|Venezuela, 1821;Pichincha|Ecuador, 1822;Ayacucho|Peru, 1824;Navarino|Greece, 1827;Alamo|Texas, 1836;San Jacinto|Texas, 1836;Chapultepec|Mexico, 1847
Balaclava|Crimea, 1854;Solferino|Italy, 1859;Puebla|Mexico, 1862;Antietam|Maryland, 1862;Gettysburg|Pennsylvania, 1863;Vicksburg|Mississippi, 1863;Gate Pa|New Zealand, 1864;Tuyuti|Paraguay, 1866;Hakodate|Japan, 1869;Little Bighorn|Montana, 1876;Isandlwana|Zululand, 1879;Rorke’s Drift|Natal, 1879;Maiwand|Afghanistan, 1880;Arica|Peru, 1880
Khartoum|Sudan, 1885;Dogali|Eritrea, 1887;Adwa|Ethiopia, 1896;San Juan Hill|Cuba, 1898;Tirad Pass|Philippines, 1899;Mukden|Manchuria, 1905;Tsushima|Korea Strait, 1905;Marne|France, 1914;Cer|Serbia, 1914;Tannenberg|East Prussia, 1914;Gallipoli|Turkey, 1915;Verdun|France, 1916;Jutland|North Sea, 1916;Vimy Ridge|France, 1917;Beersheba|The Negev, 1917
Warsaw|Poland, 1920;Sakarya|Anatolia, 1921;Annual|Morocco, 1921;Boqueron|The Chaco, 1932;Taierzhuang|China, 1938;Khalkhin Gol|Mongolia, 1939;Suomussalmi|Finland, 1940;Narvik|Norway, 1940;Dunkirk|France, 1940;Tobruk|Libya, 1941;Coral Sea|South Pacific, 1942;Midway|North Pacific, 1942;Kokoda|New Guinea, 1942;Guadalcanal|Solomon Islands, 1942
El Alamein|Egypt, 1942;Stalingrad|Russia, 1942;Kursk|Russia, 1943;Kohima|India, 1944;Imphal|India, 1944;Monte Cassino|Italy, 1944;Omaha|Normandy, 1944;Arnhem|Netherlands, 1944;Leyte Gulf|Philippines, 1944;Bastogne|Belgium, 1944;Iwo Jima|Japan, 1945;Okinawa|Japan, 1945;Inchon|Korea, 1950;Chosin|Korea, 1950;Kapyong|Korea, 1951
Dien Bien Phu|Vietnam, 1954;Khe Sanh|Vietnam, 1968;Cuito Cuanavale|Angola, 1988`.trim().split(/[;\n]/).map(s => s.split('|')))

// Capitals. A hive has no name of its own that anyone could pronounce.
export const HOMES = { republic: 'New Geneva', ballot: 'Suffrage', carthage: 'Carthage', quiet: 'Stillpoint' }
