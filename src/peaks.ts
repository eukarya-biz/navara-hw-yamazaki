/**
 * 日本の名山データ。
 * lat/lng は山頂の座標（度）、elevation は標高（m）。
 * heading / pitch / distance は、その山を最も美しく見せるカメラのフライト先。
 *   - heading: カメラの方位（度、0=北）
 *   - pitch:   俯角（度、負で見下ろす）
 *   - distance: 山頂からカメラまでの距離（m）
 */
export type Peak = {
  id: string;
  nameJa: string;
  nameEn: string;
  yomi: string;
  elevation: number;
  lat: number;
  lng: number;
  heading: number;
  pitch: number;
  distance: number;
  descJa: string;
  descEn: string;
};

export const PEAKS: Peak[] = [
  {
    id: "fuji",
    nameJa: "富士山",
    nameEn: "Mt. Fuji",
    yomi: "ふじさん",
    elevation: 3776,
    lat: 35.3606,
    lng: 138.7274,
    heading: 275,
    pitch: -9,
    distance: 20000,
    descJa: "標高3,776m、日本最高峰。均整のとれた独立峰は古来より信仰の対象であり、世界文化遺産にも登録されている。",
    descEn: "At 3,776 m, Japan's highest peak. This perfectly symmetrical solitary volcano has been an object of worship since ancient times and is a UNESCO World Heritage Site.",
  },
  {
    id: "yari",
    nameJa: "槍ヶ岳",
    nameEn: "Mt. Yarigatake",
    yomi: "やりがたけ",
    elevation: 3180,
    lat: 36.3419,
    lng: 137.6475,
    heading: 250,
    pitch: -8,
    distance: 9500,
    descJa: "標高3,180m。天を突く鋭い穂先から「日本のマッターホルン」と称される、北アルプスの象徴的な岩峰。",
    descEn: "3,180 m. Nicknamed the \"Matterhorn of Japan\" for its sharp, sky-piercing summit — an iconic rock peak of the Northern Alps.",
  },
  {
    id: "tsurugi",
    nameJa: "剱岳",
    nameEn: "Mt. Tsurugidake",
    yomi: "つるぎだけ",
    elevation: 2999,
    lat: 36.6236,
    lng: 137.6172,
    heading: 250,
    pitch: -8,
    distance: 9500,
    descJa: "標高2,999m。「岩と雪の殿堂」と呼ばれる峻険な岩稜の名峰。険しい登路で知られる。",
    descEn: "2,999 m. A rugged \"citadel of rock and snow\" famed for its steep, precipitous ridgelines and demanding climbing routes.",
  },
  {
    id: "tate",
    nameJa: "立山",
    nameEn: "Mt. Tateyama",
    yomi: "たてやま",
    elevation: 3015,
    lat: 36.5726,
    lng: 137.6197,
    heading: 255,
    pitch: -6,
    distance: 9500,
    descJa: "標高3,015m。富士山・白山と並ぶ日本三霊山のひとつ。雄大な立山連峰と氷河地形が広がる。",
    descEn: "3,015 m. One of Japan's Three Holy Mountains alongside Fuji and Haku, with a majestic range and glacial landforms.",
  },
  {
    id: "haku",
    nameJa: "白山",
    nameEn: "Mt. Hakusan",
    yomi: "はくさん",
    elevation: 2702,
    lat: 36.1553,
    lng: 136.7714,
    heading: 270,
    pitch: -10,
    distance: 12000,
    descJa: "標高2,702m。加賀の霊峰として名高い日本三名山のひとつ。高山植物の宝庫としても知られる。",
    descEn: "2,702 m. A sacred mountain of Kaga and one of Japan's Three Famous Mountains, celebrated for its abundant alpine flora.",
  },
  {
    id: "asahi",
    nameJa: "旭岳（大雪山）",
    nameEn: "Mt. Asahidake",
    yomi: "あさひだけ",
    elevation: 2291,
    lat: 43.6636,
    lng: 142.8542,
    heading: 275,
    pitch: -8,
    distance: 9500,
    descJa: "標高2,291m、北海道最高峰。大雪山連峰の主峰で、噴気を上げる火山。アイヌの人々は「カムイミンタラ（神々の遊ぶ庭）」と呼んだ。",
    descEn: "2,291 m, Hokkaido's highest peak. The main summit of the Daisetsuzan range and a steaming volcano the Ainu called \"Kamuy Mintar\" — the playground of the gods.",
  },
  {
    id: "aso",
    nameJa: "阿蘇山",
    nameEn: "Mt. Asosan",
    yomi: "あそさん",
    elevation: 1592,
    lat: 32.8847,
    lng: 131.1009,
    heading: 275,
    pitch: -13,
    distance: 13500,
    descJa: "最高峰・高岳は標高1,592m。南北25kmに及ぶ世界有数のカルデラを持つ活火山で、今も噴煙を上げる。",
    descEn: "Its highest point, Takadake, reaches 1,592 m. An active volcano with one of the world's largest calderas (25 km across), still venting smoke today.",
  },
  {
    id: "kaimon",
    nameJa: "開聞岳",
    nameEn: "Mt. Kaimondake",
    yomi: "かいもんだけ",
    elevation: 924,
    lat: 31.1806,
    lng: 130.5281,
    heading: 235,
    pitch: -9,
    distance: 5500,
    descJa: "標高924m。海に臨む端正な円錐形から「薩摩富士」と呼ばれる。薩摩半島の南端にそびえる。",
    descEn: "924 m. Nicknamed \"Satsuma Fuji\" for its graceful conical form rising by the sea at the southern tip of the Satsuma Peninsula.",
  },
];
