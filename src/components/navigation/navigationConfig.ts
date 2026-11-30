export interface NavigationItem {
  label: string
  icon: string
  path: string
  description: string
}

interface NavigationGroup {
  title: string
  items: NavigationItem[]
}

export const ADMIN_HOME = { label: '대시보드', icon: 'dashboard', path: '/dashboard',
  description: '관리자가 처리 대기 업무, 우선 확인 항목, 장소·사용자 현황과 최근 활동을 한눈에 보는 화면이에요.' }
export const ADMIN_PLACES = { label: '장소 관리', icon: 'location_on', path: '/places',
  description: '관리자가 장소를 검색하고 지도와 상세 패널에서 주소·카테고리·운영 정보를 확인하는 화면이에요. 화면에서 장소 정보와 운영 상태를 관리할 수 있어요.' }
export const MERCHANT_HOME = { label: '내 가게', icon: 'storefront', path: '/merchant',
  description: '상점주가 관리할 매장을 선택하고 가게 기본 정보와 운영 현황을 확인하는 화면이에요.' }

export const PLACE_MANAGEMENT_CHILDREN: NavigationItem[] = [
  { label: '기간형 이벤트', icon: 'event', path: '/places/events',
    description: '관리자가 장소에 연결된 팝업·공연·전시 일정을 등록하고 초안·공개·취소 상태를 관리하는 화면이에요.' },
  { label: '중복 후보 검토', icon: 'difference', path: '/places/duplicate-candidates',
    description: '관리자가 시스템이 찾은 장소 두 곳을 비교해 중복 여부를 판정하는 화면이에요. 중복으로 확정된 후보는 병합할 수 있어요.' },
  { label: '장소 병합·복구', icon: 'merge', path: '/places/duplicates',
    description: '관리자가 중복 장소를 비교해 병합하고, 이전 병합 이력을 확인하거나 복구하는 화면이에요.' },
]

export const ADMIN_NAVIGATION_GROUPS: (NavigationGroup & { id: string })[] = [
  {
    id: 'places',
    title: '장소 운영',
    items: [],
  },
  {
    id: 'reviews',
    title: '검토함',
    items: [
      { label: '커뮤니티 신고 심사', icon: 'flag', path: '/community-reports',
        description: '관리자가 게시글·댓글 신고 사유와 원문을 검토하고, 신고를 수락해 콘텐츠를 숨기거나 반려하는 화면이에요.' },
      { label: '상점주 장소 신청 심사', icon: 'assignment_turned_in', path: '/merchant-place-applications',
        description: '관리자가 기존 장소 운영 권한과 신규 장소 등록 신청을 검토하는 화면이에요. 신청 정보와 증빙을 확인하고 승인·반려하거나 처리 이력을 볼 수 있어요.' },
      { label: '예약 관리 이력', icon: 'event_available', path: '/reservations/review',
        description: '관리자가 장소 예약의 상태와 처리 이력을 조회하는 화면이에요. 예약 승인·반려는 해당 장소의 상점주가 처리해요.' },
      { label: '리뷰 삭제 요청', icon: 'rate_review', path: '/review-deletion-requests',
        description: '관리자가 상점주의 리뷰 삭제 요청 사유와 리뷰 원문을 확인하고 심사하는 화면이에요.' },
      { label: '장소 정보 검증', icon: 'fact_check', path: '/places/information-verification',
        description: '관리자가 장소 정보 신고와 반박을 판정하고, 장소별 증빙과 상점주 재확인 요청을 관리하는 화면이에요.' },
      { label: '방문자 제보·정정 심사', icon: 'person_check', path: '/visitor-verifications',
        description: '관리자가 방문자가 제출한 장소 현장 정보와 정정 요청을 검토하는 화면이에요. 제보와 정정 요청은 별도 탭에서 확인하고 처리해요.' },
    ],
  },
  {
    id: 'safety',
    title: '사용자 · 안전',
    items: [
      { label: '커뮤니티 조회', icon: 'forum', path: '/community',
        description: '관리자가 커뮤니티 게시글과 댓글을 검색·조회하고 원문과 노출 상태를 확인하는 화면이에요. 신고 판정은 별도 심사 화면에서 해요.' },
      { label: '사용자 밴', icon: 'block', path: '/bans',
        description: '관리자가 이용 제한 중인 사용자를 찾고 제재 이력을 조회하는 화면이에요. 기간제·영구 밴 처리와 해제는 화면에서 직접 할 수 있어요.' },
      { label: '사용자 역할', icon: 'manage_accounts', path: '/users/roles',
        description: '관리자가 관리자 계정의 활성 권한과 변경 이력을 조회하고 역할을 부여하거나 회수하는 화면이에요.' },
    ],
  },
  {
    id: 'growth',
    title: '성장 운영',
    items: [
      { label: '상점주 관리', icon: 'storefront', path: '/merchant-owners',
        description: '관리자가 상점주 기본 신청을 심사하고 운영 상태를 관리하는 화면이에요. 개별 장소에 대한 신청 심사는 별도 메뉴에서 해요.' },
      { label: '탐색 후보 운영', icon: 'explore', path: '/scouts',
        description: '관리자가 탐색 후보의 프로필과 활동 자격을 관리하고, 별도 탭에서 현장 제보를 심사하는 화면이에요.' },
      { label: '신뢰 점수', icon: 'verified_user', path: '/trust-score',
        description: '관리자가 신고자 신뢰 점수, 변경 이력, 이상 징후를 확인하고 관련 운영 규칙을 관리하는 화면이에요.' },
      { label: '인증 부스트', icon: 'rocket_launch', path: '/verified-boost-products',
        description: '관리자가 검증된 장소의 추천 노출을 높이는 상품을 등록하고 가격·판매 기간·판매 상태를 관리하는 화면이에요.' },
      { label: '추천 성과 · 정책', icon: 'monitoring', path: '/recommendations/metrics',
        description: '관리자가 장소별 추천 성과를 조회하고, 같은 조건에서 추천 버전과 추천 근거를 비교하는 화면이에요.' },
    ],
  },
  {
    id: 'system',
    title: '시스템',
    items: [
      { label: '데이터 품질', icon: 'rule', path: '/data-quality',
        description: '관리자가 자동으로 감지된 데이터 품질 문제를 조회하고, 대상 관리 화면으로 이동해 후속 조치를 하는 화면이에요.' },
      { label: '알림 발송 현황', icon: 'notifications_active', path: '/operations/notifications',
        description: '관리자가 알림 발송 이력과 처리 상태를 확인하는 화면이에요.' },
      { label: '운영 이력', icon: 'history', path: '/operations/history',
        description: '관리자가 관리자 작업 감사 기록과 개인정보 내보내기·탈퇴·익명화·삭제 처리 이력을 확인하는 화면이에요.' },
      { label: '미연결 파일 관리', icon: 'cloud_off', path: '/s3-orphans',
        description: '관리자가 장소 이미지에 연결되지 않은 저장소 파일을 확인하는 화면이에요. 비교가 끝난 리포트에서 직접 선택한 파일만 삭제할 수 있어요.' },
    ],
  },
]

export const MERCHANT_NAVIGATION_GROUPS: NavigationGroup[] = [
  {
    title: '장소 운영',
    items: [
      { label: '장소 운영 정보', icon: 'store', path: '/merchant/place-operations',
        description: '상점주가 선택한 매장의 운영 상태와 영업시간을 확인하고, 정규 시간과 예외 일정을 관리하는 화면이에요.' },
      { label: '리뷰 관리', icon: 'rate_review', path: '/merchant/reviews',
        description: '상점주가 선택한 매장의 리뷰를 읽고 삭제 심사를 요청하는 화면이에요. 최종 삭제 여부는 관리자가 심사해요.' },
      { label: '운영 공지', icon: 'campaign', path: '/merchant/operating-notices',
        description: '상점주가 임시 휴업이나 영업시간 변경을 방문자에게 알리는 화면이에요. 공지 내용과 노출 기간을 정해 등록하고, 필요하면 내용을 수정하거나 노출을 취소할 수 있어요.' },
      { label: '정보 재확인', icon: 'fact_check', path: '/merchant/place-reverification',
        description: '상점주가 관리자에게 받은 장소 정보 재확인 요청을 보고, 관련 정보를 확인해 답변을 제출하는 화면이에요.' },
    ],
  },
  {
    title: '장소 신청',
    items: [
      { label: '기존 장소 운영 권한 신청', icon: 'add_location_alt', path: '/merchant/place-application',
        description: '이미 등록된 장소를 선택해 운영 권한을 신청하고 처리 상태를 확인하는 화면이에요. 승인되면 상점주 계정에 해당 장소가 연결돼요.' },
      { label: '신규 장소 등록', icon: 'location_on', path: '/merchant/place-registration',
        description: '아직 등록되지 않은 장소의 주소와 기본 정보 등을 입력하고 신규 장소 등록을 신청하는 화면이에요.' },
    ],
  },
  {
    title: '콘텐츠 · 판매',
    items: [
      { label: '메뉴 관리', icon: 'restaurant_menu', path: '/merchant/menus',
        description: '상점주가 선택한 매장의 메뉴 이름·가격·노출 여부와 표시 순서를 관리하는 화면이에요.' },
      { label: '이벤트 관리', icon: 'event', path: '/merchant/campaigns',
        description: '상점주가 매장에 연결한 기간형 이벤트를 등록하고, 초안·공개·종료 상태와 운영 일정을 관리하는 화면이에요.' },
      { label: '혜택 · 쿠폰', icon: 'local_offer', path: '/merchant/offers',
        description: '상점주가 매장에 제공할 혜택을 등록·공개·종료하고 쿠폰 사용을 처리하는 화면이에요.' },
      { label: 'Verified Boost', icon: 'rocket_launch', path: '/merchant/verified-boost',
        description: '상점주가 Verified Boost 상품을 선택하고 매장에 연결해 추천 노출 집행과 중단 이력을 관리하는 화면이에요.' },
    ],
  },
  {
    title: '예약 · 정산',
    items: [
      { label: '예약 가능 시간', icon: 'calendar_add_on', path: '/merchant/reservations/setup',
        description: '상점주가 고객이 예약 신청할 수 있는 시간과 수용 인원을 등록하는 화면이에요.' },
      { label: '예약 신청 조회', icon: 'calendar_month', path: '/merchant/reservations',
        description: '상점주가 선택한 매장의 예약 신청과 상세 내용을 조회하고, 대기 중인 예약을 승인하거나 반려하는 화면이에요.' },
      { label: '결제 · 정산', icon: 'payments', path: '/merchant/payments',
        description: '상점주가 소유 장소에서 발생한 결제 내역과 정산 상태를 확인하는 화면이에요.' },
    ],
  },
]

export const ADMIN_NAVIGATION_ITEMS = [ADMIN_HOME, ADMIN_PLACES, ...PLACE_MANAGEMENT_CHILDREN, ...ADMIN_NAVIGATION_GROUPS.flatMap(group => group.items)]
export const MERCHANT_NAVIGATION_ITEMS = [MERCHANT_HOME, ...MERCHANT_NAVIGATION_GROUPS.flatMap(group => group.items)]
