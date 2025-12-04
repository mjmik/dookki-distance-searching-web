// ===============================
//  두끼 매장 거리 검색 main.js
// ===============================

let STORES = [];
const MAX_SUGGESTIONS = 10;

// ---------------------------
// 1) Haversine 거리 계산
// ---------------------------
function haversine(lat1, lon1, lat2, lon2) {
  const R = 6371;
  const toRad = (deg) => (deg * Math.PI) / 180;

  lat1 = toRad(lat1);
  lon1 = toRad(lon1);
  lat2 = toRad(lat2);
  lon2 = toRad(lon2);

  const dlat = lat2 - lat1;
  const dlon = lon2 - lon1;

  const a =
    Math.sin(dlat / 2) ** 2 +
    Math.cos(lat1) * Math.cos(lat2) * Math.sin(dlon / 2) ** 2;

  const c = 2 * Math.asin(Math.sqrt(a));
  return R * c;
}

// ---------------------------
// 2) JSON 로드 (쓰레기 데이터 제거)
// ---------------------------
async function loadStores() {
  try {
    const res = await fetch("./dookki_stores.json");
    const raw = await res.json();

    // name 이 없거나 빈 문자열인 데이터는 제외
    STORES = raw.filter(
      (s) => s && s.name && typeof s.name === "string" && s.name.trim() !== ""
    );

    console.log(
      "원본 데이터 개수:", raw.length,
      "/ 유효한 매장 데이터 개수:", STORES.length
    );
    if (STORES.length > 0) {
      console.log("첫 번째 매장 예시:", STORES[0]);
    }
  } catch (e) {
    console.error("JSON 로드 중 에러:", e);
  }
}

// ---------------------------
// 3) 거리 기반 검색
// ---------------------------
function findNearestStores(query, topN = 5) {
  if (!STORES || STORES.length === 0) {
    console.warn("STORES 비어 있음 (데이터 아직 로드 안 됨)");
    return { base: null, list: [] };
  }

  const candidates = STORES.filter((s) => {
    if (!s || !s.name) return false;
    return s.name.includes(query);
  });

  console.log("검색어:", query, "/ 후보 개수:", candidates.length);

  if (candidates.length === 0) {
    return { base: null, list: [] };
  }

  // 정확 일치 우선
  const exact = candidates.find((s) => s.name === query);
  const base = exact || candidates[0];

  const baseLat = base.lat;
  const baseLon = base.lon;
  const baseRegion = base.region;
  const baseName = base.name;

  console.log("기준 매장:", base);

  let sameRegion = STORES.filter(
    (s) => s.region === baseRegion && s.name !== baseName
  );

  sameRegion = sameRegion.map((s) => {
    const dist = haversine(baseLat, baseLon, s.lat, s.lon);
    return { ...s, distance: dist };
  });

  sameRegion.sort((a, b) => a.distance - b.distance);

  return {
    base,
    list: sameRegion.slice(0, topN),
  };
}

// ---------------------------
// 4) 자동완성(연관검색어) 업데이트
// ---------------------------
function updateSuggestions() {
  const input = document.getElementById("store-input");
  const box = document.getElementById("suggestions");
  if (!input || !box) return;

  const q = input.value.trim();

  // 아무것도 없거나 너무 짧으면 숨김
  if (!q) {
    box.style.display = "none";
    box.innerHTML = "";
    return;
  }

  // 이름에 q 가 포함된 매장 찾기
  let matches = STORES.filter((s) => {
    if (!s || !s.name) return false;
    return s.name.includes(q);
  });

  // 너무 많으면 상위 몇 개만
  matches = matches.slice(0, MAX_SUGGESTIONS);

  if (matches.length === 0) {
    box.style.display = "none";
    box.innerHTML = "";
    return;
  }

  // 목록 다시 렌더링
  box.innerHTML = "";
  for (const s of matches) {
    const item = document.createElement("div");
    item.className = "suggest-item";
    item.textContent = s.name;

    // 클릭하면 입력창에 세팅 + 목록 숨기기
    item.addEventListener("click", () => {
      input.value = s.name;
      box.style.display = "none";
      box.innerHTML = "";
      input.focus();
    });

    box.appendChild(item);
  }
  box.style.display = "block";
}

// ---------------------------
// 5) 검색 버튼 클릭 처리
// ---------------------------
function onSearchClick() {
  const input = document.getElementById("store-input");
  const resultDiv = document.getElementById("result");

  if (!input || !resultDiv) {
    console.error("입력창 또는 결과 영역을 찾을 수 없습니다.");
    return;
  }

  const query = input.value.trim();
  if (!query) {
    alert("검색할 매장명을 입력하세요.");
    return;
  }

  const { base, list } = findNearestStores(query);

  resultDiv.innerHTML = "";

  if (!base) {
    resultDiv.textContent = `'${query}' 와(과) 일치하는 매장을 찾을 수 없습니다.`;
    return;
  }

  const baseHtml = `
    <h3>기준 매장</h3>
    <p><b>매장명</b>: ${base.name}</p>
    <p><b>지역</b>: ${base.region} ${base.city || ""}</p>
    <p><b>주소</b>: ${base.address || ""}</p>
    <hr />
  `;
  resultDiv.insertAdjacentHTML("beforeend", baseHtml);

  if (!list.length) {
    resultDiv.insertAdjacentHTML(
      "beforeend",
      "<p>같은 광역시/도 내 다른 매장이 없습니다.</p>"
    );
    return;
  }

  let listHtml = "<h3>가까운 매장 상위 5개</h3><ol>";
  for (const s of list) {
    listHtml += `
      <li>
        <b>${s.name}</b> (${s.region} ${s.city || ""})<br/>
        거리: ${s.distance.toFixed(2)} km<br/>
        주소: ${s.address || ""}
      </li>
    `;
  }
  listHtml += "</ol>";

  resultDiv.insertAdjacentHTML("beforeend", listHtml);
}

// ---------------------------
// 6) 초기화
// ---------------------------
async function init() {
  await loadStores();

  const btn = document.getElementById("search-btn");
  const input = document.getElementById("store-input");

  if (!btn || !input) {
    console.error("버튼 또는 입력창을 찾을 수 없습니다.");
    return;
  }

  btn.addEventListener("click", onSearchClick);

  // 엔터로 검색
  input.addEventListener("keydown", (e) => {
    if (e.key === "Enter") {
      onSearchClick();
    }
  });

  // 입력할 때마다 자동완성 갱신
  input.addEventListener("input", updateSuggestions);

  // 포커스를 잃으면 자동완성 살짝 딜레이 후 숨기기 (클릭할 시간 확보)
  const box = document.getElementById("suggestions");
  input.addEventListener("blur", () => {
    setTimeout(() => {
      if (box) {
        box.style.display = "none";
      }
    }, 150);
  });

  console.log("UI 초기화 완료");
}

window.addEventListener("DOMContentLoaded", init);
