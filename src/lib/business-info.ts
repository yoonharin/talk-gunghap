/**
 * 판매자(사업자) 정보. 모든 화면 하단, 이용약관, 환불 정책, 개인정보처리방침이 함께 쓴다.
 * 사업자등록증이 바뀌면 여기 한 곳만 고친다.
 */

export const BUSINESS = {
  name: "터틀(Turtle STUDIO)",
  representative: "윤병연",
  registrationNumber: "451-02-01759",
  address: "경기도 안성시 대덕면 중앙로 50-11",
  phone: "010-3991-4027",
  email: "turtle.s.t.udio2612@gmail.com",
  /** 통신판매업 신고번호. 간이과세자는 신고 면제(전자상거래법 시행령·공정위 고시). 신고하면 번호로 바꾼다 */
  mailOrderNumber: "간이과세자 신고 면제",
} as const;

/** 약관·방침 시행일 */
export const POLICY_EFFECTIVE_DATE = "2026년 12월 3일";
