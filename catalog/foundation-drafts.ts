// Editorial input only. Never import from client code. Hangul is also the exact text sent to the TTS model.
// AI-drafted and published without native review by owner decision (ADR 0006).
import type { Term } from '../src/foundations/course.ts'

function term(id: string, hangul: string, romanization: string, english: string, heard?: true): Term {
  return { id, hangul, romanization, english, heard }
}

const sino: [number, string, string][] = [
  [0, '영', 'yeong'],
  [11, '십일', 'si-bil'], [12, '십이', 'si-bi'], [13, '십삼', 'sip-ssam'],
  [14, '십사', 'sip-ssa'], [15, '십오', 'si-bo'], [16, '십육', 'sim-nyuk'],
  [17, '십칠', 'sip-chil'], [18, '십팔', 'sip-pal'], [19, '십구', 'sip-kku'],
  [20, '이십', 'i-sip'], [30, '삼십', 'sam-sip'], [40, '사십', 'sa-sip'],
  [50, '오십', 'o-sip'], [60, '육십', 'yuk-ssip'], [70, '칠십', 'chil-ssip'],
  [80, '팔십', 'pal-ssip'], [90, '구십', 'gu-sip'],
  [21, '이십일', 'i-si-bil'], [34, '삼십사', 'sam-sip-ssa'], [58, '오십팔', 'o-sip-pal'],
]

export const drafts: Term[] = [
  ...sino.map(([n, word, rom]) => term('sino-' + n, word, rom, n + ' (Sino-Korean)')),
  term('native-11', '열하나', 'yeol-ha-na', 'eleven (native Korean)'),
  term('native-20', '스물', 'seu-mul', 'twenty (native Korean)'),
  term('twenty-people', '스무 명', 'seu-mu myeong', 'twenty people'),
  term('weekday-1', '월요일', 'wo-ryo-il', 'Monday'),
  term('weekday-2', '화요일', 'hwa-yo-il', 'Tuesday'),
  term('weekday-3', '수요일', 'su-yo-il', 'Wednesday'),
  term('weekday-4', '목요일', 'mo-gyo-il', 'Thursday'),
  term('weekday-5', '금요일', 'geu-myo-il', 'Friday'),
  term('weekday-6', '토요일', 'to-yo-il', 'Saturday'),
  term('weekday-7', '일요일', 'i-ryo-il', 'Sunday'),
  term('saturday-open-heard', '토요일 오전 열 시에 열어요.', 'to-yo-il o-jeon yeol ssi-e yeo-reo-yo', 'We open at 10 a.m. on Saturday.', true),
  term('month-1', '일월', 'i-rwol', 'January'),
  term('month-2', '이월', 'i-wol', 'February'),
  term('month-3', '삼월', 'sa-mwol', 'March'),
  term('month-4', '사월', 'sa-wol', 'April'),
  term('month-5', '오월', 'o-wol', 'May'),
  term('month-6', '유월', 'yu-wol', 'June'),
  term('month-7', '칠월', 'chi-rwol', 'July'),
  term('month-8', '팔월', 'pa-rwol', 'August'),
  term('month-9', '구월', 'gu-wol', 'September'),
  term('month-10', '시월', 'si-wol', 'October'),
  term('month-11', '십일월', 'si-bi-rwol', 'November'),
  term('month-12', '십이월', 'si-bi-wol', 'December'),
  term('july-arrival', '칠월 십오일에 체크인해요.', 'chi-rwol si-bo-i-re che-keu-in-hae-yo', 'I’m checking in on July 15.'),
  term('july-departure', '칠월 십팔일에 체크아웃해요.', 'chi-rwol sip-pa-ri-re che-keu-a-u-tae-yo', 'I’m checking out on July 18.'),
  term('confirm-arrival', '체크인이 칠월 십오일 맞아요?', 'che-keu-i-ni chi-rwol si-bo-il ma-ja-yo', 'Is July 15 the check-in date?'),
  term('confirm-departure', '체크아웃이 칠월 십팔일 맞아요?', 'che-keu-a-u-si chi-rwol sip-pa-ril ma-ja-yo', 'Is July 18 the check-out date?'),
]
