export type ZoneId = 'south' | 'center' | 'west' | 'east' | 'north';

export interface ZoneMeta {
  id: ZoneId;
  label: string;
  shortLabel: string;
  accentHex: string;
}

export interface SchoolLocation {
  id: string;
  name: string;
  shortName: string;
  zone: ZoneId;
  description: string;
  position: [number, number, number];
  labelOffsetY: number;
  cameraPosition: [number, number, number];
  cameraTarget: [number, number, number];
}

export const SCHOOL_NAME = 'โรงเรียนหวัดบ่อ(นันทวิทยา)นครปากเกร็ด ๑';

export const OVERVIEW_CAMERA = {
  position: [0, 64, 82] as [number, number, number],
  target: [0, 0, 2] as [number, number, number],
};

export const ZONES: ZoneMeta[] = [
  {
    id: 'south',
    label: 'ด้านหน้า (ทิศใต้)',
    shortLabel: 'ด้านหน้า',
    accentHex: '#ea580c',
  },
  {
    id: 'center',
    label: 'โซนกลาง',
    shortLabel: 'โซนกลาง',
    accentHex: '#0284c7',
  },
  {
    id: 'west',
    label: 'โซนซ้าย',
    shortLabel: 'โซนซ้าย',
    accentHex: '#16a34a',
  },
  {
    id: 'east',
    label: 'โซนขวา',
    shortLabel: 'โซนขวา',
    accentHex: '#d97706',
  },
  {
    id: 'north',
    label: 'โซนบน',
    shortLabel: 'โซนบน',
    accentHex: '#7c3aed',
  },
];

export const SCHOOL_LOCATIONS: SchoolLocation[] = [
  // ด้านหน้า (ทิศใต้)
  {
    id: 'main-road',
    name: 'ถนนใหญ่หน้าโรงเรียน',
    shortName: 'ถนนใหญ่',
    zone: 'south',
    description: 'ถนนหลักด้านหน้าโรงเรียน พร้อมทางม้าลายและไฟส่องสว่างตลอดแนวหน้าโรงเรียน',
    position: [-20, 0, 48],
    labelOffsetY: 5.5,
    cameraPosition: [-12, 16, 72],
    cameraTarget: [-14, 0, 46],
  },
  {
    id: 'school-sign',
    name: 'ป้ายชื่อโรงเรียน',
    shortName: 'ป้ายชื่อโรงเรียน',
    zone: 'south',
    description: 'ป้ายชื่อโรงเรียนหวัดบ่อ(นันทวิทยา)นครปากเกร็ด ๑ ตั้งโดดเด่นบริเวณด้านหน้าข้างประตูทางเข้า',
    position: [-6.5, 0, 40.8],
    labelOffsetY: 5.2,
    cameraPosition: [-6.5, 6.5, 54],
    cameraTarget: [-6.5, 2.2, 40.5],
  },
  {
    id: 'front-gate',
    name: 'ประตูทางเข้า',
    shortName: 'ประตูทางเข้า',
    zone: 'south',
    description: 'ซุ้มประตูทางเข้าหลักด้านหน้าโรงเรียน ประดับลวดลายไทยสีทองสวยงาม',
    position: [3, 0, 40],
    labelOffsetY: 8.2,
    cameraPosition: [5, 10, 58],
    cameraTarget: [3, 3.2, 39],
  },
  {
    id: 'guardhouse',
    name: 'ป้อมยาม',
    shortName: 'ป้อมยาม',
    zone: 'south',
    description: 'จุดรักษาความปลอดภัยและอำนวยความสะดวกแก่ผู้ปกครองและผู้มาติดต่อบริเวณประตูหน้า',
    position: [10.5, 0, 35.8],
    labelOffsetY: 5.5,
    cameraPosition: [14, 9, 50],
    cameraTarget: [10.5, 2, 35.8],
  },
  {
    id: 'octagonal-pavilion',
    name: 'ศาลา 8 เหลี่ยม',
    shortName: 'ศาลา 8 เหลี่ยม',
    zone: 'south',
    description: 'ศาลาทรงแปดเหลี่ยมหลังคาซ้อนชั้น สำหรับพักผ่อนและนั่งรอรับ-ส่งนักเรียน',
    position: [-10, 0, 32.5],
    labelOffsetY: 8.2,
    cameraPosition: [-6, 11, 49],
    cameraTarget: [-10, 2.8, 32.5],
  },
  {
    id: 'health-pavilion',
    name: 'ศาลาส่งเสริมสุขภาพ',
    shortName: 'ศาลาส่งเสริมสุขภาพ',
    zone: 'south',
    description: 'อาคารศาลาบริการด้านสุขภาพและการปฐมพยาบาลเบื้องต้นสำหรับนักเรียน',
    position: [-24, 0, 33],
    labelOffsetY: 6.5,
    cameraPosition: [-20, 12, 50],
    cameraTarget: [-24, 2.2, 33],
  },
  {
    id: 'learning-pavilion',
    name: 'ศาลาส่งเสริมการเรียนรู้',
    shortName: 'ศาลาส่งเสริมการเรียนรู้',
    zone: 'south',
    description: 'ศาลาอเนกประสงค์ด้านหน้าสำหรับจัดกิจกรรมเสริมการเรียนรู้และมุมอ่านหนังสือ',
    position: [23.5, 0, 33],
    labelOffsetY: 6.5,
    cameraPosition: [25, 12, 51],
    cameraTarget: [23.5, 2.2, 33],
  },
  {
    id: 'front-restroom',
    name: 'ห้องน้ำประถม (ด้านหน้า)',
    shortName: 'ห้องน้ำประถม (หน้า)',
    zone: 'south',
    description: 'อาคารห้องน้ำนักเรียนระดับประถมศึกษา บริเวณมุมด้านหน้าทิศตะวันออก',
    position: [45, 0, 35],
    labelOffsetY: 5.5,
    cameraPosition: [44, 11, 51],
    cameraTarget: [45, 1.8, 35],
  },

  // โซนกลาง
  {
    id: 'multipurpose-field',
    name: 'สนามอเนกประสงค์',
    shortName: 'สนามอเนกประสงค์',
    zone: 'center',
    description: 'ลานกีฬาและโดมหลังคาโค้งโปร่งแสงขนาดใหญ่ ใช้จัดกิจกรรมหน้าเสาธงและกีฬาหลากหลายชนิด',
    position: [0, 0, -2],
    labelOffsetY: 13.5,
    cameraPosition: [18, 22, 30],
    cameraTarget: [0, 3, -2],
  },
  {
    id: 'playground',
    name: 'สนามเครื่องเล่นเด็ก',
    shortName: 'สนามเครื่องเล่นเด็ก',
    zone: 'center',
    description: 'ลานเครื่องเล่นสีสันสดใสพร้อมสไลเดอร์ ชิงช้า และพื้นรองรับแรงกระแทกอย่างปลอดภัย',
    position: [-24.5, 0, -4],
    labelOffsetY: 6.2,
    cameraPosition: [-15, 13, 14],
    cameraTarget: [-24.5, 1.5, -4],
  },
  {
    id: 'flagpole',
    name: 'เสาธงชาติ',
    shortName: 'เสาธงชาติ',
    zone: 'center',
    description: 'บริเวณลานเสาธงชาติไทย ตั้งอยู่ด้านข้างสนามอเนกประสงค์ฝั่งทิศตะวันออก',
    position: [24, 0, -6],
    labelOffsetY: 14.5,
    cameraPosition: [12, 13, 12],
    cameraTarget: [24, 5.5, -6],
  },
  {
    id: 'buddha-shrine',
    name: 'พระพุทธรูป',
    shortName: 'พระพุทธรูป',
    zone: 'center',
    description: 'หอพระพุทธรูปประจำโรงเรียน ประดิษฐานในศาลาจัตุรมุขสีทองอันสง่างาม',
    position: [24.5, 0, 8.5],
    labelOffsetY: 7.5,
    cameraPosition: [13, 9, 20],
    cameraTarget: [24.5, 2.5, 8.5],
  },

  // โซนซ้าย
  {
    id: 'fueangfa-building',
    name: 'อาคารเฟื้องฟ้า',
    shortName: 'อาคารเฟื้องฟ้า',
    zone: 'west',
    description: 'อาคารเรียน 3 ชั้นฝั่งซ้ายของโรงเรียน ประดับพุ่มดอกเฟื้องฟ้าสีสดใสตลอดแนว',
    position: [-34, 0, 1],
    labelOffsetY: 12.2,
    cameraPosition: [-13, 18, 18],
    cameraTarget: [-34, 4.5, 1],
  },
  {
    id: 'chankrapho-building',
    name: 'อาคารจันทร์กระพ้อ',
    shortName: 'อาคารจันทร์กระพ้อ',
    zone: 'west',
    description: 'อาคารเรียน 2 ชั้นขนานกับอาคารเฟื้องฟ้า บรรยากาศร่มรื่นใกล้สวนสมุนไพร',
    position: [-43.5, 0, 2],
    labelOffsetY: 10.5,
    cameraPosition: [-26, 17, 22],
    cameraTarget: [-43.5, 3.8, 2],
  },
  {
    id: 'petanque-court',
    name: 'สนามเปตอง',
    shortName: 'สนามเปตอง',
    zone: 'west',
    description: 'สนามกีฬาเปตองพื้นทรายมาตรฐาน บริเวณมุมซ้ายบนใกล้ประตูหลังโรงเรียน',
    position: [-47, 0, -28],
    labelOffsetY: 4.8,
    cameraPosition: [-33, 13, -14],
    cameraTarget: [-47, 0.8, -28],
  },
  {
    id: 'herb-garden',
    name: 'แหล่งการเรียนรู้ไม้ดอกไม้ประดับพืชและสมุนไพร',
    shortName: 'สวนไม้ดอกและสมุนไพร',
    zone: 'west',
    description: 'แปลงเกษตรและสวนการเรียนรู้ไม้ดอกไม้ประดับ พืชผัก และสมุนไพรไทยริมกำแพงฝั่งซ้าย',
    position: [-51.5, 0, 3],
    labelOffsetY: 5.5,
    cameraPosition: [-37, 13, 18],
    cameraTarget: [-51.5, 1.2, 3],
  },
  {
    id: 'wet-waste-pit',
    name: 'บ่อขยะเปียก',
    shortName: 'บ่อขยะเปียก',
    zone: 'west',
    description: 'จุดคัดแยกขยะอินทรีย์และทำปุ๋ยหมักชีวภาพเพื่อสิ่งแวดล้อม บริเวณมุมซ้ายล่าง',
    position: [-50.5, 0, 32.5],
    labelOffsetY: 5.0,
    cameraPosition: [-39, 12, 46],
    cameraTarget: [-50.5, 1.0, 32.5],
  },

  // โซนขวา
  {
    id: 'ratchaphruek-building',
    name: 'อาคารราชพฤกษ์',
    shortName: 'อาคารราชพฤกษ์',
    zone: 'east',
    description: 'อาคารเรียน 3 ชั้นขนาดใหญ่ฝั่งขวาของโรงเรียน รายล้อมด้วยต้นราชพฤกษ์ดอกเหลืองอร่าม',
    position: [39, 0, 6],
    labelOffsetY: 12.2,
    cameraPosition: [18, 18, 24],
    cameraTarget: [39, 4.5, 6],
  },
  {
    id: 'canteen',
    name: 'โรงอาหาร',
    shortName: 'โรงอาหาร',
    zone: 'east',
    description: 'โรงอาหารหลังคาโค้งโปร่งสบาย รองรับนักเรียนรับประทานอาหารกลางวันได้อย่างทั่วถึง',
    position: [43, 0, -26],
    labelOffsetY: 9.8,
    cameraPosition: [24, 16, -10],
    cameraTarget: [43, 3.2, -26],
  },
  {
    id: 'kindergarten-restroom',
    name: 'ห้องน้ำอนุบาล',
    shortName: 'ห้องน้ำอนุบาล',
    zone: 'east',
    description: 'ห้องน้ำสำหรับนักเรียนระดับอนุบาล ออกแบบน่ารักสีสันสดใสและปลอดภัย',
    position: [50.5, 0, 12],
    labelOffsetY: 5.8,
    cameraPosition: [35, 11, 25],
    cameraTarget: [50.5, 1.8, 12],
  },

  // โซนบน
  {
    id: 'phuttharaksa-building',
    name: 'อาคารพุทธรักษา',
    shortName: 'อาคารพุทธรักษา',
    zone: 'north',
    description: 'อาคารเรียนหลัก 3 ชั้นด้านหลัง (ทิศเหนือ) มองเห็นสนามอเนกประสงค์ได้อย่างชัดเจน',
    position: [12.5, 0, -33],
    labelOffsetY: 12.2,
    cameraPosition: [12.5, 18, -8],
    cameraTarget: [12.5, 4.5, -33],
  },
  {
    id: 'north-restroom',
    name: 'ห้องน้ำประถม (โซนบน)',
    shortName: 'ห้องน้ำประถม (บน)',
    zone: 'north',
    description: 'อาคารห้องน้ำนักเรียนประถมศึกษาโซนทิศเหนือ ใกล้ประตูเล็กหลังโรงเรียน',
    position: [-24, 0, -33.5],
    labelOffsetY: 5.8,
    cameraPosition: [-24, 11, -16],
    cameraTarget: [-24, 1.8, -33.5],
  },
  {
    id: 'school-coop',
    name: 'สหกรณ์โรงเรียน',
    shortName: 'สหกรณ์โรงเรียน',
    zone: 'north',
    description: 'ร้านสหกรณ์โรงเรียน จำหน่ายเครื่องเขียน อุปกรณ์การเรียน และของว่างสำหรับนักเรียน',
    position: [-11.5, 0, -33.5],
    labelOffsetY: 6.2,
    cameraPosition: [-11.5, 10, -16],
    cameraTarget: [-11.5, 2.0, -33.5],
  },
  {
    id: 'back-small-gate',
    name: 'ทางเข้าโรงเรียนประตูเล็กหลังโรงเรียน',
    shortName: 'ประตูเล็กหลังโรงเรียน',
    zone: 'north',
    description: 'ประตูทางเข้า-ออกสำหรับนักเรียนและผู้ปกครองฝั่งด้านหลังโรงเรียน',
    position: [-35, 0, -40],
    labelOffsetY: 6.5,
    cameraPosition: [-35, 10, -24],
    cameraTarget: [-35, 2.2, -40],
  },
  {
    id: 'back-large-gate',
    name: 'ทางเข้าโรงเรียนประตูใหญ่หลังโรงเรียน',
    shortName: 'ประตูใหญ่หลังโรงเรียน',
    zone: 'north',
    description: 'ประตูใหญ่ด้านหลังโรงเรียนสำหรับรถรับ-ส่งนักเรียนและเชื่อมต่อกับถนนด้านหลัง',
    position: [-47, 0, -40],
    labelOffsetY: 7.2,
    cameraPosition: [-47, 11, -22],
    cameraTarget: [-47, 2.5, -40],
  },
];
