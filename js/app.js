(function () {

  // [v13.2] 저장 기록 모양 검사: 다른 버전·손상된 기록이 들어 있어도 화면이 멈추지 않게
  window.cnArr = function (v) { return Array.isArray(v) ? v.filter(function (x) { return x != null; }) : []; };
  window.cnObj = function (v) { return (v && typeof v === 'object' && !Array.isArray(v)) ? v : {}; };
  window.cnKind = function (v, d) {
    if (v == null) return d;
    if (Array.isArray(d)) return window.cnArr(v);
    if (d && typeof d === 'object') return window.cnObj(v);
    if (d != null && typeof v !== typeof d) return d;
    return v;
  };

  // Safari 시크릿 모드 및 인앱 브라우저 SecurityError 방어용 Safe Storage (Cache-Aside / Write-Through)
  const _inMemoryStorage = {};
    function escapeHtml(str) {
    if (typeof str !== 'string') return '';
    return str
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#039;');
  }
  window.escapeHtml = escapeHtml;
  const safeStorage = (typeof window !== 'undefined' && window.safeStorage && window.safeStorage._isMock) ? window.safeStorage : {
    isPersistent: function() {
      try {
        const ls = (typeof window !== 'undefined' && window.localStorage) ? window.localStorage : (typeof localStorage !== 'undefined' ? localStorage : null);
        if (!ls) return false;
        const testKey = '__storage_test__';
        ls.setItem(testKey, testKey);
        ls.removeItem(testKey);
        return true;
      } catch (e) {
        return false;
      }
    },
    getLastSavedTime: function() {
      return this.getItem('civil_nav_last_saved_time') || null;
    },
    getItem: function(key) {
      if (_inMemoryStorage.hasOwnProperty(key)) {
        return _inMemoryStorage[key];
      }
      try {
        const ls = (typeof window !== 'undefined' && window.localStorage) ? window.localStorage : (typeof localStorage !== 'undefined' ? localStorage : null);
        if (ls) {
          const val = ls.getItem(key);
          if (val !== null) {
            _inMemoryStorage[key] = val;
            return val;
          }
        }
      } catch (e) {}
      return null;
    },
    _lastWriteFailed: false,
    _isRestoring: false,
    setItem: function(key, val) {
      const strVal = String(val);
      _inMemoryStorage[key] = strVal;
      try {
        const ls = (typeof window !== 'undefined' && window.localStorage) ? window.localStorage : (typeof localStorage !== 'undefined' ? localStorage : null);
        if (ls) {
          ls.setItem(key, strVal);
          this._lastWriteFailed = false;
        }
      } catch (e) {
        this._lastWriteFailed = true;
      }
      if (key !== 'civil_nav_last_saved_time' && !this._isRestoring) {
        const d = new Date();
        const tStr = d.getFullYear() + '.' + String(d.getMonth() + 1).padStart(2, '0') + '.' + String(d.getDate()).padStart(2, '0') + ' ' + String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0');
        _inMemoryStorage['civil_nav_last_saved_time'] = tStr;
        try {
          const ls = (typeof window !== 'undefined' && window.localStorage) ? window.localStorage : (typeof localStorage !== 'undefined' ? localStorage : null);
          if (ls) ls.setItem('civil_nav_last_saved_time', tStr);
        } catch (e) {
          this._lastWriteFailed = true;
        }
        if (typeof window !== 'undefined' && typeof window.updateStorageStatusIndicator === 'function') {
          window.updateStorageStatusIndicator();
        }
      }
    },
    removeItem: function(key) {
      delete _inMemoryStorage[key];
      try {
        const ls = (typeof window !== 'undefined' && window.localStorage) ? window.localStorage : (typeof localStorage !== 'undefined' ? localStorage : null);
        if (ls) {
          ls.removeItem(key);
        }
      } catch (e) {}
      if (typeof window !== 'undefined' && typeof window.updateStorageStatusIndicator === 'function') {
        window.updateStorageStatusIndicator();
      }
    },
    clear: function() {
      for (const k in _inMemoryStorage) {
        if (k.startsWith('civil_nav_') || k.startsWith('civil_quiz_')) {
          delete _inMemoryStorage[k];
        }
      }
      try {
        const ls = (typeof window !== 'undefined' && window.localStorage) ? window.localStorage : (typeof localStorage !== 'undefined' ? localStorage : null);
        if (ls && ls.length !== undefined) {
          const keysToRemove = [];
          for (let i = 0; i < ls.length; i++) {
            const k = ls.key(i);
            if (k && (k.startsWith('civil_nav_') || k.startsWith('civil_quiz_'))) {
              keysToRemove.push(k);
            }
          }
          keysToRemove.forEach(function(k) { ls.removeItem(k); });
        }
      } catch (e) {}
    },
    exportAll: function() {
      const dump = {
        app: 'CivilNavigator',
        version: '9.1',
        exportedAt: new Date().toISOString(),
        data: {}
      };
      const keys = new Set();
      for (const k in _inMemoryStorage) {
        if (k.startsWith('civil_nav_') || k.startsWith('civil_quiz_')) {
          keys.add(k);
        }
      }
      try {
        if (typeof window !== 'undefined' && window.localStorage) {
          for (let i = 0; i < window.localStorage.length; i++) {
            const k = window.localStorage.key(i);
            if (k && (k.startsWith('civil_nav_') || k.startsWith('civil_quiz_'))) {
              keys.add(k);
            }
          }
        }
      } catch (e) {}
      keys.forEach(k => {
        if (k.startsWith('civil_nav_') || k.startsWith('civil_quiz_')) {
          const val = this.getItem(k);
          if (val !== null && val !== undefined) {
            dump.data[k] = String(val);
          }
        }
      });
      return JSON.stringify(dump, null, 2);
    },
    importAll: function(jsonStr) {
      try {
        if (typeof jsonStr !== 'string' || !jsonStr.trim()) {
          return { success: false, reason: 'INVALID_INPUT', message: '백업 파일 데이터가 비어 있습니다.' };
        }
        const parsed = JSON.parse(jsonStr);
        // 1. Root structure validation (Strict app identifier and version check)
        if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
          return { success: false, reason: 'INVALID_FORMAT', message: '유효하지 않은 백업 파일 형식입니다.' };
        }
        if (parsed.app !== 'CivilNavigator' && parsed.app !== 'Civil_Navigator') {
          return { success: false, reason: 'INVALID_APP', message: 'Civil Navigator 백업 파일이 아닙니다.' };
        }
        const supportedVersions = ['3.5', '9.0', '9.1', '9.2', '9.3', '9.4', '9.5', '9.6', '9.7', '9.8', '9.9', '10.0', '11.0', 'v9.5', 'v9.6', 'v9.7', 'v9.8', 'v10.0', 'v11.0'];
        if (!supportedVersions.includes(String(parsed.version))) {
          return { success: false, reason: 'UNSUPPORTED_VERSION', message: '지원되지 않는 백업 파일 버전(' + parsed.version + ')입니다.' };
        }
        if (!parsed.data || typeof parsed.data !== 'object' || Array.isArray(parsed.data)) {
          return { success: false, reason: 'NO_DATA', message: '백업 데이터 항목이 유효하지 않습니다.' };
        }

        // 2. Data entries validation
        const validKeyPattern = /^(civil_nav_|civil_quiz_)[a-zA-Z0-9_-]+$/;
        const keys = Object.keys(parsed.data);
        for (let i = 0; i < keys.length; i++) {
          const k = keys[i];
          if (!validKeyPattern.test(k)) {
            return { success: false, reason: 'INVALID_KEY', message: '유효하지 않은 데이터 키가 포함되어 있습니다: ' + k };
          }
          const val = parsed.data[k];
          if (val !== null && typeof val !== 'string') {
            return { success: false, reason: 'INVALID_VALUE', message: '데이터 형식이 올바르지 않습니다.' };
          }
          if (typeof val === 'string' && val.length > 500000) {
            return { success: false, reason: 'VALUE_TOO_LARGE', message: '데이터 크기가 제한을 초과했습니다.' };
          }
        }

        // 2-B. [v10.0 핵심 수정] 기존 기록 삭제(this.clear) 이전 전체 도메인 값·JSON 사전 검증 (손상된 백업으로부터 기존 기록 100% 보호)
        if (parsed.data.civil_nav_active_planner_track !== undefined && parsed.data.civil_nav_active_planner_track !== null) {
          const legacyTrackMap = { construction: 'con', consulting: 'eng', design: 'eng', public: 'pub', civil_service: 'pub', safety: 'pivot' };
          const rawTrack = String(parsed.data.civil_nav_active_planner_track).trim();
          const mappedTrack = legacyTrackMap[rawTrack] || rawTrack;
          const validPlannerTracks = ['con', 'eng', 'pub', 'cm', 'pivot'];
          if (!validPlannerTracks.includes(mappedTrack)) {
            return {
              success: false,
              reason: 'INVALID_PLANNER_TRACK',
              message: '백업 파일의 준비 계획 트랙 값(' + rawTrack + ')이 유효하지 않아 복원을 중단했습니다. 기존 기록은 그대로 보호되었습니다.'
            };
          }
          parsed.data.civil_nav_active_planner_track = mappedTrack;
        }

        if (parsed.data.civil_nav_spec_track !== undefined && parsed.data.civil_nav_spec_track !== null) {
          const validSpecTracks = ['all', 'construction', 'consulting', 'public', 'civil_service', 'safety'];
          const rawSpecTrack = String(parsed.data.civil_nav_spec_track).trim();
          if (!validSpecTracks.includes(rawSpecTrack)) {
            return {
              success: false,
              reason: 'INVALID_SPEC_TRACK',
              message: '백업 파일의 진로 트랙 값(' + rawSpecTrack + ')이 유효하지 않아 복원을 중단했습니다. 기존 기록은 그대로 보호되었습니다.'
            };
          }
        }

        if (parsed.data.civil_nav_target_company !== undefined && parsed.data.civil_nav_target_company !== null) {
          const validCompanies = ['korail', 'ex_corp', 'lh_corp', 'nat_9', 'seoul_9', 'molit_7', 'loc_7', 'const_major', 'design_major', 'safety_major'];
          const rawComp = String(parsed.data.civil_nav_target_company).trim();
          if (!validCompanies.includes(rawComp)) {
            return {
              success: false,
              reason: 'INVALID_TARGET_COMPANY',
              message: '백업 파일의 목표 기관 값(' + rawComp + ')이 유효하지 않아 복원을 중단했습니다. 기존 기록은 그대로 보호되었습니다.'
            };
          }
        }

        if (parsed.data.civil_quiz_audience !== undefined && parsed.data.civil_quiz_audience !== null) {
          const rawAud = String(parsed.data.civil_quiz_audience).trim();
          if (rawAud !== 'univ' && rawAud !== 'pre') {
            return {
              success: false,
              reason: 'INVALID_QUIZ_AUDIENCE',
              message: '백업 파일의 설문 대상 신분 값(' + rawAud + ')이 유효하지 않아 복원을 중단했습니다. 기존 기록은 그대로 보호되었습니다.'
            };
          }
        }

        // 2-C. 구버전 기준일 확인 값(기관 단위 저장 또는 다른 공고번호 verified) 호환 처리: 공고번호(noticeId) 불일치 시 미확인으로 초기화
        if (parsed.data.civil_nav_cutoff_verify === 'verified') {
          const restoredTargetComp = parsed.data.civil_nav_target_company || 'ex_corp';
          const restoredCutoffTarget = parsed.data.civil_nav_cutoff_verify_target;
          const expectedNoticeId = (typeof window.getNoticeVerificationKey === 'function')
            ? window.getNoticeVerificationKey(restoredTargetComp)
            : restoredTargetComp;
          if (!restoredCutoffTarget || restoredCutoffTarget !== expectedNoticeId) {
            parsed.data.civil_nav_cutoff_verify = 'unverified';
            delete parsed.data.civil_nav_cutoff_verify_target;
          }
        }

        const jsonArrayKeys = ['civil_nav_specs', 'civil_nav_bookmarked_depts', 'civil_nav_bookmarks', 'civil_nav_lab_records'];
        for (let aIdx = 0; aIdx < jsonArrayKeys.length; aIdx++) {
          const ak = jsonArrayKeys[aIdx];
          if (parsed.data[ak] !== undefined && parsed.data[ak] !== null && parsed.data[ak] !== '') {
            try {
              const arrParsed = JSON.parse(parsed.data[ak]);
              if (!Array.isArray(arrParsed)) {
                return { success: false, reason: 'INVALID_JSON_ARRAY', message: '백업 항목(' + ak + ')의 배열 형식이 올바르지 않습니다. 기존 기록은 보호되었습니다.' };
              }
              let migratedLabArray = false;
              for (let itemIdx = 0; itemIdx < arrParsed.length; itemIdx++) {
                const elem = arrParsed[itemIdx];
                if (ak === 'civil_nav_specs') {
                  if (typeof elem !== 'string' || elem.trim().length === 0 || elem.length > 80) {
                    return { success: false, reason: 'INVALID_SPECS_ITEM', message: '백업 항목(civil_nav_specs) 내부에 유효하지 않은 스펙 ID가 포함되어 복원을 중단했습니다. 기존 기록은 보호되었습니다.' };
                  }
                } else if (ak === 'civil_nav_bookmarked_depts' || ak === 'civil_nav_bookmarks') {
                  if (!elem || typeof elem !== 'object' || Array.isArray(elem) ||
                      typeof elem.id !== 'string' || elem.id.trim().length === 0 || elem.id.length > 80 ||
                      typeof elem.name !== 'string' || elem.name.trim().length === 0 || elem.name.length > 120 ||
                      (elem.savedAt !== undefined && typeof elem.savedAt !== 'string')) {
                    return { success: false, reason: 'INVALID_BOOKMARK_ITEM', message: '백업 항목(' + ak + ') 내부에 손상된 관심 직무 항목이 포함되어 복원을 중단했습니다. 기존 기록은 보호되었습니다.' };
                  }
                } else if (ak === 'civil_nav_lab_records') {
                  if (!elem || typeof elem !== 'object' || Array.isArray(elem) ||
                      typeof elem.title !== 'string' || elem.title.trim().length === 0 || elem.title.length > 200 ||
                      typeof elem.date !== 'string' || elem.date.trim().length === 0 || elem.date.length > 40 ||
                      (elem.type !== undefined && elem.type !== 'beam' && elem.type !== 'cpm')) {
                    return { success: false, reason: 'INVALID_LAB_RECORD_ITEM', message: '백업 항목(civil_nav_lab_records) 내부에 손상된 실습 기록 항목이 포함되어 복원을 중단했습니다. 기존 기록은 보호되었습니다.' };
                  }
                  // 구버전 정상 백업 호환: details가 null이거나 생략된 옛 CPM/단순보 완주 기록은 정상 수용 후 표준 객체로 변환
                  if (elem.details === null || elem.details === undefined) {
                    if (!elem.type) {
                      elem.type = (elem.title.indexOf('단순보') !== -1) ? 'beam' : 'cpm';
                    }
                    elem.details = {
                      status: '이전 버전 실습 완주 기록 (상세 답안 미포함)',
                      legacyRecord: true
                    };
                    migratedLabArray = true;
                  } else if (typeof elem.details !== 'object' || Array.isArray(elem.details)) {
                    return { success: false, reason: 'INVALID_LAB_RECORD_ITEM', message: '백업 항목(civil_nav_lab_records)의 상세 풀이 형식(details)이 손상되어 복원을 중단했습니다. 기존 기록은 보호되었습니다.' };
                  }
                }
              }
              if (migratedLabArray) {
                parsed.data[ak] = JSON.stringify(arrParsed);
              }
            } catch (errArr) {
              return { success: false, reason: 'INVALID_JSON_ARRAY', message: '백업 항목(' + ak + ') JSON 파싱에 실패했습니다. 기존 기록은 보호되었습니다.' };
            }
          }
        }

        const jsonObjectKeys = ['civil_nav_cpm_draft', 'civil_nav_beam_draft', 'civil_quiz_answers'];
        for (let oIdx = 0; oIdx < jsonObjectKeys.length; oIdx++) {
          const ok = jsonObjectKeys[oIdx];
          if (parsed.data[ok] !== undefined && parsed.data[ok] !== null && parsed.data[ok] !== '') {
            try {
              const objParsed = JSON.parse(parsed.data[ok]);
              if (!objParsed || typeof objParsed !== 'object' || Array.isArray(objParsed)) {
                return { success: false, reason: 'INVALID_JSON_OBJECT', message: '백업 항목(' + ok + ')의 객체 형식이 올바르지 않습니다. 기존 기록은 보호되었습니다.' };
              }
              if (ok === 'civil_quiz_answers') {
                const qKeys = Object.keys(objParsed);
                for (let qkIdx = 0; qkIdx < qKeys.length; qkIdx++) {
                  const qk = qKeys[qkIdx];
                  const qv = objParsed[qk];
                  if (!/^q?(1[0-2]|[1-9])$/.test(qk) || typeof qv !== 'number' || !Number.isInteger(qv) || qv < 0 || qv > 5) {
                    return { success: false, reason: 'INVALID_QUIZ_ANSWERS', message: '백업 항목(civil_quiz_answers) 내부 응답 값이 올바르지 않아 복원을 중단했습니다. 기존 기록은 보호되었습니다.' };
                  }
                }
              }
            } catch (errObj) {
              return { success: false, reason: 'INVALID_JSON_OBJECT', message: '백업 항목(' + ok + ') JSON 파싱에 실패했습니다. 기존 기록은 보호되었습니다.' };
            }
          }
        }

        // 3. Custom planner items validation if present
        if (parsed.data.civil_nav_planner_custom) {
          try {
            const customList = JSON.parse(parsed.data.civil_nav_planner_custom);
            if (!Array.isArray(customList)) return { success: false, reason: 'INVALID_PLANNER', message: '플래너 데이터 형식이 올바르지 않습니다.' };
            let migratedPlanner = false;
            for (let j = 0; j < customList.length; j++) {
              const it = customList[j];
              if (!it || typeof it !== 'object' || Array.isArray(it)) return { success: false, reason: 'INVALID_PLANNER', message: '플래너 데이터 항목이 올바르지 않습니다.' };
              if (typeof it.text !== 'string' || it.text.trim().length === 0 || it.text.length > 300) return { success: false, reason: 'INVALID_PLANNER', message: '플래너 과제 내용이 올바르지 않거나 너무 깁니다.' };
              if (it.done === undefined) {
                it.done = false;
                migratedPlanner = true;
              } else if (typeof it.done !== 'boolean') {
                return { success: false, reason: 'INVALID_PLANNER', message: '플래너 완료 상태값이 올바르지 않습니다.' };
              }
              if (it.id && (typeof it.id !== 'string' || !/^[a-zA-Z0-9_-]+$/.test(it.id))) return { success: false, reason: 'INVALID_PLANNER', message: '플래너 항목 ID 형식이 올바르지 않습니다.' };
            }
            if (migratedPlanner) {
              parsed.data.civil_nav_planner_custom = JSON.stringify(customList);
            }
          } catch(e) {
            return { success: false, reason: 'INVALID_PLANNER', message: '플래너 데이터 파싱에 실패했습니다.' };
          }
        }

        // 4. 사전 영구 저장 가능 여부 검사 (Issue B: 저장 불가 환경에서 복원 성공 오표시 방지)
        if (!this.isPersistent()) {
          return {
            success: false,
            reason: 'STORAGE_UNWRITABLE',
            message: '브라우저 영구 저장소(localStorage)가 비활성화되어 있거나(시크릿 모드/쿠키 차단 등) 저장 공간이 부족합니다.\n\n현재 환경에서는 새로고침 시 복원 내용이 영구 보존되지 않으므로 복원을 중단합니다. 일반 브라우징 창에서 다시 시도해 주세요. 기존 데이터는 안전하게 보존되었습니다.'
          };
        }

        // 5. 원자적 롤백(Rollback)을 위한 기존 상태 스냅샷 생성
        const rollbackSnapshot = {};
        const ls = (typeof window !== 'undefined' && window.localStorage) ? window.localStorage : (typeof localStorage !== 'undefined' ? localStorage : null);
        if (ls && typeof ls.length === 'number') {
          for (let i = 0; i < ls.length; i++) {
            const k = ls.key(i);
            if (k && (k.startsWith('civil_nav_') || k.startsWith('civil_quiz_'))) {
              rollbackSnapshot[k] = ls.getItem(k);
            }
          }
        }
        if (typeof _inMemoryStorage === 'object') {
          Object.keys(_inMemoryStorage).forEach(k => {
            if (k.startsWith('civil_nav_') || k.startsWith('civil_quiz_')) {
              if (rollbackSnapshot[k] === undefined) {
                rollbackSnapshot[k] = _inMemoryStorage[k];
              }
            }
          });
        }

        const restoreRollback = () => {
          this._isRestoring = true;
          try {
            this.clear();
            Object.keys(rollbackSnapshot).forEach(sk => {
              if (rollbackSnapshot[sk] !== null && rollbackSnapshot[sk] !== undefined) {
                this.setItem(sk, rollbackSnapshot[sk]);
              }
            });
          } finally {
            this._isRestoring = false;
          }
          try {
            if (typeof window !== 'undefined') {
              if (typeof window.loadSavedChecklist === 'function') window.loadSavedChecklist();
              if (typeof window.renderPlannerChecklist === 'function') window.renderPlannerChecklist();
              if (typeof window.updateStorageStatusIndicator === 'function') window.updateStorageStatusIndicator();
            }
          } catch (reErr) {}
        };

        // 6~9. Clean Wipe + Apply Restored Keys + UI Refresh (어느 단계에서든 예외 발생 시 기존 스냅샷으로 100% 롤백)
        try {
          this.clear();
          this._lastWriteFailed = false;

          if (typeof document !== 'undefined') {
            const chks = document.querySelectorAll('.spec-chk');
            if (chks && chks.forEach) chks.forEach(c => c.checked = false);
            ['sel_add_license', 'sel_history', 'sel_civil_eng_state', 'sel_safety_type'].forEach(id => {
              const el = document.getElementById(id);
              if (el) el.value = 'none';
            });
            const cutoffEl = document.getElementById('sel_cutoff_verify');
            if (cutoffEl) cutoffEl.value = 'unverified';
          }

          this._isRestoring = true;
          try {
            for (let i = 0; i < keys.length; i++) {
              const k = keys[i];
              if (parsed.data[k] !== null && parsed.data[k] !== undefined) {
                this.setItem(k, parsed.data[k]);
                if (this._lastWriteFailed) {
                  restoreRollback();
                  return {
                    success: false,
                    reason: 'QUOTA_EXCEEDED',
                    message: '저장 도중 브라우저 저장 공간이 초과되었습니다.\n기존 상태로 안전하게 롤백되었습니다. 브라우저 저장공간을 정리한 후 다시 시도해 주세요.'
                  };
                }
              }
            }

            // 8. 사후 검증 (Read-back Verification Check)
            for (let i = 0; i < keys.length; i++) {
              const k = keys[i];
              if (parsed.data[k] !== null && parsed.data[k] !== undefined) {
                const verifyVal = this.getItem(k);
                if (verifyVal !== parsed.data[k]) {
                  restoreRollback();
                  return {
                    success: false,
                    reason: 'VERIFICATION_FAILED',
                    message: '저장 데이터 검증에 실패했습니다. 기존 상태로 안전하게 복원되었습니다.'
                  };
                }
              }
            }
          } finally {
            this._isRestoring = false;
          }

          // 검증 성공 후 복원 시각 메타데이터 기록 (저장 시각 정상 갱신)
          const d = new Date();
          const tStr = d.getFullYear() + '.' + String(d.getMonth() + 1).padStart(2, '0') + '.' + String(d.getDate()).padStart(2, '0') + ' ' + String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0');
          this.setItem('civil_nav_last_restored_time', tStr);

          // 9. Refresh All Components
          if (typeof window !== 'undefined') {
            if (typeof window.setQuizAudience === 'function') {
              const restoredAud = this.getItem('civil_quiz_audience');
              window.setQuizAudience(restoredAud === 'pre' ? 'pre' : 'univ');
            }
            if (typeof window.loadSavedChecklist === 'function') {
              window.loadSavedChecklist();
            }
            if (typeof window.initChecklistFromStorage === 'function') {
              window.initChecklistFromStorage();
            }
            if (typeof window.calculateScore === 'function') {
              window.calculateScore();
            }
            if (typeof window.renderPlannerChecklist === 'function') {
              window.renderPlannerChecklist();
            }
            if (typeof window.renderActionPlanner === 'function') {
              window.renderActionPlanner();
            }
            if (typeof window.updateMyRecordsModalData === 'function') {
              window.updateMyRecordsModalData();
            }
            if (typeof window.updateStorageStatusIndicator === 'function') {
              window.updateStorageStatusIndicator();
            }
            if (typeof window.renderCurrentPracticalQuestion === 'function') {
              window.renderCurrentPracticalQuestion();
            }
            if (typeof window.renderPracticalMatrix === 'function') {
              window.renderPracticalMatrix();
            }
            if (typeof window.updatePracticalStatsUI === 'function') {
              window.updatePracticalStatsUI();
            }
          }
          return true;
        } catch (applyOrRenderErr) {
          restoreRollback();
          return {
            success: false,
            reason: 'RESTORE_APPLY_ERROR',
            message: '데이터 복원 적용 중 오류가 발생하여 기존 기록으로 안전하게 되돌렸습니다: ' + applyOrRenderErr.message
          };
        }
      } catch (e) {
        console.error('Failed to import user backup data:', e);
        return { success: false, reason: 'EXCEPTION', message: '데이터 복원 처리 중 예기치 않은 오류가 발생했습니다: ' + e.message };
      }
    }
  };
  window.safeStorage = safeStorage;

  window.updateStorageStatusIndicator = function() {
    const indicators = document.querySelectorAll('.storage-status-badge');
    const isPersist = safeStorage.isPersistent() && !safeStorage._lastWriteFailed;
    const lastSaved = safeStorage.getLastSavedTime();
    
    indicators.forEach(el => {
      if (safeStorage._lastWriteFailed) {
        el.className = 'storage-status-badge inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-amber-50 border border-amber-300 text-amber-900 text-[11px] sm:text-xs font-semibold';
        el.innerHTML = '<i class="fa-solid fa-triangle-exclamation text-amber-600"></i><span>저장 공간 부족 등으로 현재 창에서만 임시 유지됩니다</span>';
      } else if (isPersist) {
        el.className = 'storage-status-badge inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-800 text-[11px] sm:text-xs font-semibold';
        el.innerHTML = '<i class="fa-solid fa-hard-drive text-emerald-600"></i><span>이 브라우저에 저장됨 ' + (lastSaved ? '(' + lastSaved + ')' : '') + '</span>';
      } else {
        el.className = 'storage-status-badge inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-amber-50 border border-amber-200 text-amber-800 text-[11px] sm:text-xs font-semibold';
        el.innerHTML = '<i class="fa-solid fa-triangle-exclamation text-amber-600"></i><span>현재 창에서만 임시 유지됩니다 (시크릿/쿠키 제한)</span>';
      }
    });
  };

  window.exportUserData = function() {
    try {
      const dataStr = safeStorage.exportAll();
      const blob = new Blob([dataStr], { type: 'application/json;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const d = new Date();
      const dateStr = d.getFullYear() + String(d.getMonth() + 1).padStart(2, '0') + String(d.getDate()).padStart(2, '0');
      const filename = 'civil_navigator_backup_' + dateStr + '.json';
      
      const a = document.createElement('a');
      a.href = url;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
      alert('내 학습·스펙·계획 데이터가 안전하게 다운로드되었습니다.\n파일명: ' + filename);
    } catch (e) {
      alert('데이터 내보내기 중 오류가 발생했습니다: ' + e.message);
    }
  };

  window.triggerImportUserData = function() {
    const input = document.getElementById('backup-file-input');
    if (input) input.click();
  };

  window._pendingRestoreData = null;
  window._pendingRestoreJson = null;

  window.openRestoreConfirmModal = function(parsed, jsonStr) {
    window._pendingRestoreData = parsed;
    window._pendingRestoreJson = jsonStr;

    const dateEl = document.getElementById('restore-file-date');
    const planEl = document.getElementById('restore-plan-count');
    const quizEl = document.getElementById('restore-quiz-status');
    const cpmEl = document.getElementById('restore-cpm-status');

    if (dateEl) {
      if (parsed.exportedAt) {
        try {
          const d = new Date(parsed.exportedAt);
          dateEl.textContent = d.getFullYear() + '년 ' + (d.getMonth() + 1) + '월 ' + d.getDate() + '일 ' + String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0');
        } catch (e) {
          dateEl.textContent = parsed.exportedAt;
        }
      } else {
        dateEl.textContent = '날짜 미상';
      }
    }

    if (planEl) {
      let count = 0;
      if (parsed.data) {
        for (const k in parsed.data) {
          if (k.startsWith('civil_nav_plan_') && parsed.data[k] === 'true') count++;
        }
        if (parsed.data.civil_nav_planner_custom) {
          try {
            const custom = JSON.parse(parsed.data.civil_nav_planner_custom);
            if (Array.isArray(custom)) count += custom.length;
          } catch (e) {}
        }
      }
      planEl.textContent = count > 0 ? (count + '개 항목 완료/저장') : '기록 없음';
    }

    if (quizEl) {
      if (parsed.data && parsed.data.civil_quiz_completed === 'true') {
        quizEl.textContent = '12문항 응답 완료';
      } else if (parsed.data && parsed.data.civil_quiz_answers) {
        try {
          const ans = JSON.parse(parsed.data.civil_quiz_answers);
          const c = Object.keys(ans).length;
          quizEl.textContent = c + '문항 작성 중';
        } catch (e) {
          quizEl.textContent = '응답 없음';
        }
      } else {
        quizEl.textContent = '응답 없음';
      }
    }

    if (cpmEl) {
      cpmEl.textContent = (parsed.data && parsed.data.civil_nav_cpm_draft) ? '작성 중인 초안 있음' : '없음';
    }

    const modal = document.getElementById('restore-confirm-modal');
    if (modal) {
      modal.classList.remove('hidden');
      if (typeof window.pushActiveModal === 'function') {
        window.pushActiveModal('restore-confirm-modal', window.closeRestoreConfirmModal);
      }
      const focusBtn = modal.querySelector('button');
      if (focusBtn) setTimeout(() => focusBtn.focus(), 50);
    }
  };

  window.closeRestoreConfirmModal = function() {
    const modal = document.getElementById('restore-confirm-modal');
    if (modal) modal.classList.add('hidden');
    if (typeof window.removeActiveModal === 'function') {
      window.removeActiveModal('restore-confirm-modal');
    }
    if (!window._activeModalStack || window._activeModalStack.length === 0) {
      document.body.style.overflow = '';
    }
    window._pendingRestoreData = null;
    window._pendingRestoreJson = null;
    const fileInput = document.getElementById('backup-file-input');
    if (fileInput) fileInput.value = '';
  };

  window.executePendingRestore = function() {
    if (!window._pendingRestoreJson) return;
    try {
      const res = safeStorage.importAll(window._pendingRestoreJson);
      if (res === true || (res && res.success)) {
        alert('데이터 복원이 성공적으로 완료되었습니다! 최신 상태를 반영하기 위해 페이지를 새로고침합니다.');
        window.location.reload();
      } else {
        const msg = (res && res.message) ? res.message : '유효하지 않은 백업 파일 형식이거나 복원에 실패했습니다.';
        alert('⚠️ 데이터 복원 실패 안내\n\n' + msg);
        // 저장 실패 시 새로고침하지 않음 (메모리 유실 및 무의미한 새로고침 차단)
      }
    } catch (err) {
      alert('데이터 복원 중 오류가 발생했습니다: ' + err.message);
    }
  };

  window.handleBackupFileSelect = function(e) {
    const file = e.target.files && e.target.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = function(evt) {
      try {
        const content = evt.target.result;
        const parsed = JSON.parse(content);
        if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed) || parsed.app !== 'CivilNavigator' || !parsed.data) {
          alert('유효하지 않은 백업 파일 형식입니다. Civil Navigator 백업 JSON 파일을 선택해 주세요.');
          return;
        }
        openRestoreConfirmModal(parsed, content);
      } catch (err) {
        alert('백업 파일을 읽지 못했어요. 파일이 손상됐거나 Civil Navigator에서 저장한 기록 파일(.json)이 아닐 수 있어요. 내 기록 → 기록 파일 저장으로 받은 파일을 골라 주세요.');
      }
    };
    reader.readAsText(file);
  };

  
  
  /* ==================================================================
   * [TOSS SUITE 1] 초개인화 '3초 마이 커리어 피드' 엔진 (12대 하이퍼 매트릭스)
   * ================================================================== */
  const FEED_STATE = {
    status: 'g12',
    value: 'worklife',
    style: 'office',
    hasInteracted: false
  };

  // 12대 정밀 맞춤 솔루션 매트릭스 (가치 4종 x 업무환경 3종 + 학년/상태별 맞춤 액션)
  const FEED_SOLUTIONS_MAP = {
    // [1] IT·금융 피보팅 (pivot)
    'pivot_office': {
      badge: '판교·강남 테크 기업 상주 💻',
      matchReason: '코딩 및 3D 데이터 모델링에 관심이 있고 판교·강남권 IT 오피스 근무를 희망하는 성향에 최적화된 경로입니다.',
      caution: '전통 토목 자격보다 Python 알고리즘, CS 코딩테스트 및 BIM 모델링 툴 포트폴리오를 별도로 구축해야 합니다.',
      title: 'ConTech & 스마트건설 IT (마이다스IT · BIM · 프롭테크)',
      salary: {
        main: '초봉 4,500만 ~ 5,500만 원 수준 (업계 참고 · 작성자 추정치)',
        sub: 'CS 코딩테스트 개발자 트랙 vs BIM 모델링 테크니션 트랙 구분'
      },
      courses: {
        main: '스마트건설공학 · 공학컴퓨팅 · 수치해석',
        sub: 'Python 코딩, 3D BIM 데이터 모델링 핵심'
      },
      action: {
        main: 'BIM 운용전문가 or SQLD or Python 포폴',
        sub_g12: '파이썬 기초 문법 및 3D 모델링 툴(Revit) 독학 추천',
        sub_g3: '스마트건설 챌린지 공모전 출전 및 BIM 프로젝트 연계',
        sub_g4: '졸업예정자 기사 취득 및 BIM/DX 포트폴리오로 ConTech·마이다스IT 지원',
        sub_liberal: '비전공 출신의 차별화 역량을 증명하는 IT 융합 포트폴리오'
      },
      warning: {
        main: '복잡한 수기 계산 대신 코딩과 소프트웨어 개발!',
        sub: '전통 건설 현장을 떠나 IT 테크 업계로 직행하는 혁신 루트'
      },
      tabKey: 'paths',
      subId: 'pivoting-guide'
    },
    'pivot_admin': {
      badge: '여의도·테헤란로 금융가 디벨로퍼 💼',
      matchReason: '공학적 도면 독해력과 금융·투자 분석 지식을 융합하여 인프라 민자사업(PPP)이나 부동산 PF를 기획하고자 하는 분께 적합합니다.',
      caution: '부동산 PF 경기 및 금리 변동에 따른 실적 변동성이 있으며, 금융/재무 지식 및 인턴십 등 실무 역량 검증 과정이 요구됩니다.',
      title: '부동산 개발(PF 대체투자) & 인프라 금융 사업기획',
      salary: {
        main: '초임 4,800만 ~ 5,500만 원 (성과급 별도 · 업계 참고 작성자 추정치)',
        sub: '증권사 IB, 자산운용사 대체투자팀, 부동산 신탁사'
      },
      courses: {
        main: '공학경제 · 도시계획 · 부동산금융론',
        sub: '인프라 사업성 평가(B/C 분석), 투자 타당성 모델링'
      },
      action: {
        main: '투자자산운용사(투운사) or CFA Level 1',
        sub_g12: '경제학 원론 청강 및 DART 공시 사업보고서 분석',
        sub_g3: '투자자산운용사 등 금융 기초 학습 및 인프라 개발 스터디',
        sub_g4: '기사/어학 요건 충족 후 대체투자/개발사업 인턴십 및 공채 지원',
        sub_liberal: '문과적 기획력과 상경계 지식을 토목 전공에 입히는 최고의 피보팅'
      },
      warning: {
        main: '안전모 벗고 여의도 금융가에서 인프라 펀드 운용!',
        sub: '공학 베이스의 대체투자 분석가는 금융권에서 귀한 대우'
      },
      tabKey: 'paths',
      subId: 'pivoting-guide'
    },
    'pivot_site': {
      badge: '법정 선임 자격 & 안전관리 직무 🛡️',
      matchReason: '중대재해처벌법 시행 이후 지속되는 건설 안전관리자 법정 선임 요건에 맞춰 안전 전문 커리어를 개척하려는 분께 적합합니다.',
      caution: '현장 안전사고 발생 시 안전관리자로서의 법적 조사 및 행정 책임 부담이 크며, 현장 근로자와의 안전 수칙 준수 갈등 조율이 일상적입니다.',
      title: '대기업 건설안전 & 중대재해 ESG 전문직',
      salary: {
        main: '초임 4,800만 ~ 5,500만 원 수준 (대기업 공고·업계 참고 작성자 추정치)',
        sub: '대형 종합건설사 안전직군 전담 공채 or 제조·공공 안전관리자'
      },
      courses: {
        main: '건설안전공학 · 산업안전보건법 · 위험성평가실무',
        sub: '중대재해처벌법 판례, 현장 패트롤 및 TBM 실무'
      },
      action: {
        main: '건설안전기사 or 산업안전기사 취득',
        sub_g12: '산업안전보건법 법령 독해 및 안전관리 기본 상식 습득',
        sub_g3: '산업안전보건법령 및 위험성평가 기초 학습, 4학년 기사 응시자격 확인',
        sub_g4: '졸업예정자 자격 충족 후 건안기 취득 및 대형 건설사 안전직 공채 지원',
        sub_liberal: '까다로운 역학 계산보다 법령 해석, 위험성평가 서류 작성 역량이 중요'
      },
      warning: {
        main: '법정 자격 기반의 독립적 안전 커리어 트랙',
        sub: '건설안전 법령 및 위험성평가 중심 실무로 비전공·복수전공자도 도전 가능한 경로'
      },
      tabKey: 'paths',
      subId: 'paths'
    },

    // [2] 워라밸 & 정주 여건 (worklife) — 지역 조건(본사/순환/관내)과 근무시간 조건 분리 명시
    'worklife_office': {
      badge: '수도권·본사 내근 중심 엔지니어링 💧',
      matchReason: '[지역 조건] 전국 현장 숙소 순환 대신 수도권 본사 사무실 내근 비중이 높으며, [근무시간 조건] 상하수도·수자원 기본계획 등 비교적 예측 가능한 일정으로 설계를 수행하고자 하는 성향에 적합합니다.',
      caution: '[근무시간 유의] 과업 납품(마감) 및 인허가 심의 직전에는 집중 야근이 발생할 수 있으며, [지역 유의] 사업 단계에 따라 현장조사·기술지원 출장이 병행됩니다.',
      title: '엔지니어링 설계사 [상하수도부 · 수자원부]',
      salary: {
        main: '초봉 4,200만 ~ 4,700만 원 (2025~2026 상위 엔지니어링사 기본급 기준, 성과급·OT 별도 · 작성자 추정)',
        sub: '도화, 유신, 건화, 한국종합기술 등 본사 설계실 중심 근무'
      },
      courses: {
        main: '수리학 · 상하수도공학 · 하천공학 · 환경공학',
        sub: '수질모델링, 하수관망 해석(EPA-SWMM), 수문학'
      },
      action: {
        main: '토목기사 + 상하수도/수리학 전공 역량 확보',
        sub_g12: '유체역학/수리학 핵심 개념 이해 및 우수 학점 성취',
        sub_g3: '수리학·상하수도 전공 심화 이수 및 4학년 토목기사 응시자격 점검',
        sub_g4: '응시자격 충족 후 토목기사 취득 및 수자원·상하수도 포트폴리오 완성',
        sub_liberal: '사무실 기반 설계·해석 업무 비중이 높고 기본계획 수립 위주로 안정적인 부서 (단, 현장조사·감리 파견 등은 프로젝트별 발생 가능)'
      },
      warning: {
        main: '사무실 중심 설계 업무 비중이 높은 부서 (마감 시즌 야근 구분 확인)',
        sub: '기본계획 기반 프로젝트 위주이나 사업 단계에 따라 현장조사 및 관계기관 협의 출장 병행'
      },
      tabKey: 'explorer',
      subId: 'explorer'
    },
    'worklife_admin': {
      badge: '법정 정년(60세) 기반 고용 안정성 🏛️',
      matchReason: '[근무시간·안정성 조건] 법정 정년(60세) 보장과 평시 비교적 규칙적인 일과를 중시하는 분께 적합하며, [지역 조건] 연고지 정주를 원하면 지방직 공무원을, 전국 사업소 순환이 가능하면 SOC 공기업을 구분해 선택할 수 있습니다.',
      caution: '[지역 유의] 도로공사·LH·K-water 등 주요 SOC 공기업은 2~3년 주기 전국 지사 순환근무가 원칙이며, [근무시간 유의] 우기·설해 비상근무 및 국정감사 시즌 초과근무가 존재합니다.',
      title: '주요 SOC 공기업 & 국가·지방직 토목직 공무원',
      salary: {
        main: '9급 공무원 기본급 월 213.3만 원·수당 포함 연 3,428만 원 수준[인사혁신처 발표] / ALIO 신입 초임(대졸 사무직 공시, 2025 결산→2026 예산): 한국도로공사 4,236.9만→4,385만 원 · LH 4,118.4만→4,218.4만 원 (토목 채용공고상 처우 별도)',
        sub: '한국도로공사, LH, 한국수자원공사, 국가철도공단, 국토부·지자체 등'
      },
      courses: {
        main: '응용역학 · 수리수문학 · 토질역학 · 철근콘크리트 · 측량학 · 상하수도',
        sub: '공기업 전공필기(4~6과목) 및 7급(전공 4과목) / 9급 공무원(응용역학·토목설계) 핵심 과목군'
      },
      action: {
        main: '토목기사 + 한국사 1~2급 + 컴활 1급 + 토익 700~800+',
        sub_g12: '학점 3.0 이상 유지하며 한국사 1급, 컴활 1급 조기 취득',
        sub_g3: '토목 6대 역학과목 학점 관리 및 공인어학(토익) 성적 미리 확보',
        sub_g4: '졸업예정자 자격으로 토목기사 취득 및 NCS + 전공 필기 집중 올인',
        sub_liberal: '복잡한 실무 포트폴리오보다 정량 시험(객관식 필기) 점수로 결판내는 전형'
      },
      warning: {
        main: '사기업 대비 고용 안정성과 예측 가능한 일과 지향 (공기업 순환 vs 지방직 정주 구분)',
        sub: '우기·동절기 비상근무 및 지자체 민원 응대 스트레스는 현실적 감안 필요'
      },
      tabKey: 'paths',
      subId: 'paths'
    },
    'worklife_site': {
      badge: '발주처 대행 품질·공정 감독 (감리·CM) 📋',
      matchReason: '[근무시간 조건] 시공사처럼 직접 돌관공사를 수행하기보다 시방서와 도면 기준에 따라 검측·승인하므로 시공사 대비 근무시간이 비교적 규칙적입니다.',
      caution: '[지역 유의] 공사 현장에 상주하는 감리단 특성상 프로젝트별 전국 현장 이동이 기본이며, [근무시간 유의] 주요 구조물 타설 및 준공 검측 시 연장근무가 발생할 수 있습니다.',
      title: '건설사업관리 (감리 · CM 검측 엔지니어)',
      salary: {
        main: '초임 4,000만 ~ 4,500만 원 선 (대형 CM·감리사 현장 상주 기준 · 작성자 추정치)',
        sub: '도화, 유신, 건화, 한미글로벌, 희림 등 CM사업본부 신입'
      },
      courses: {
        main: '토목시공학 · 건설품질관리 · 토목재료학 · 측량학',
        sub: '국가건설기준(KCS) 품질시험기준 및 공정표 독해'
      },
      action: {
        main: '토목기사 + 건설기술인협회 경력관리 등록',
        sub_g12: '토목재료학, 품질관리, 측량학 기본기 다지기',
        sub_g3: '품질시험기준(KCS) 및 시공관리 기초 학습, 현장실습 기회 탐색',
        sub_g4: '졸업예정자 기사 취득 및 메이저 엔지니어링사 CM사업본부 신입 공채 지원',
        sub_liberal: '복잡한 수학 계산보다 규정 준수, 서류 행정 및 원칙 중심 성향에 매우 적합'
      },
      warning: {
        main: '발주처 대행 품질·공정 검측 중심 업무 (현장 여건별 확인 필요)',
        sub: '시방서 및 인허가 기준에 따른 서류·도면 검토 위주이나 준공 및 타설 공정에 따른 초과근무 발생 가능'
      },
      tabKey: 'paths',
      subId: 'paths'
    },

    // [3] 압도적 초봉 & 목돈 마련 (money)
    'money_site': {
      badge: '20대 최고 연봉 6,000만 원 안팎 & 종잣돈 집중 💰',
      matchReason: '초봉 5,000만 후반~6,000만 원 선의 높은 총보상과 현장 숙식 지원 환경을 통해 사회초년생 초기 저축 여력을 집중적으로 확보하고자 하는 도전적 성향에 적합합니다.',
      caution: '전국 현장 순환 근무, 새벽 7시 TBM 출근, 토요일 격주 근무 등 육체적·환경적 피로도가 수반됩니다.',
      title: '대형 종합건설사 [현장 공사팀]',
      salary: {
        main: '계약 기본급 4,800만~5,300만 원[2025~2026 업계 참고] (현장수당 합산 세전 총보상 5,600만~6,400만 원 선, 경영성과급 별도 · 작성자 추정)',
        sub: '현대, 대우, GS, 포스코, DL이앤씨 등 시평 상위 종합건설사'
      },
      courses: {
        main: '토목시공학 · 철근콘크리트 · 토질역학 · 구조역학',
        sub: '가설구조물 설계, 수화열 균열 제어, 현장 안전관리'
      },
      action: {
        main: '토목기사 + 건안기(쌍기사 우대) + 오픽 IM2/토스 130+',
        sub_g12: '체력 관리, 토스/오픽 말하기 어학 미리 획득',
        sub_g3: '시공·구조 전공 연계 학습, 오픽/토스 어학 확보 및 4학년 기사 응시자격 확인',
        sub_g4: '졸업예정자 자격 충족 후 토목기사/건안기 취득 및 하반기 시공 공채 집중 지원',
        sub_liberal: '체력과 소통력만 있다면 고연봉을 받으며 현장 사령관으로 고속 성장'
      },
      warning: {
        main: '신입 기준 높은 계약 연봉과 현장 숙식 지원으로 초기 저축 여력이 우수함',
        sub: '전국 현장 순환 근무와 조기 출근 일정을 감내할 수 있는 활동적인 인재에 적합'
      },
      tabKey: 'paths',
      subId: 'paths'
    },
    'money_admin': {
      badge: '공사비·계약을 관리하는 현장 공무·원가 직무 💰',
      matchReason: '설계변경과 기성 청구, 실행예산 관리를 통해 현장의 원가와 계약 조건을 조율하는 핵심 관리 직무입니다.',
      caution: '발주처·감리단과의 협상 스트레스 및 방대한 기안 문서·내역서 검토로 인한 업무 집중도가 높습니다.',
      title: '대형 종합건설사 [현장 공무과 & 본사 견적부]',
      salary: {
        main: '계약 기본급 4,800만~5,300만 원[2025~2026 업계 참고] (현장 배치 시 현장수당 합산 세전 총보상 5,600만~6,400만 원 선, 경영성과급 별도 · 작성자 추정)',
        sub: '대형건설사 본사 견적실 or 대형 현장 공무팀'
      },
      courses: {
        main: '건설적산학 · 공사계약일반조건 · 공학경제',
        sub: '설계변경, 기성 청구, 실행예산 원가 관리'
      },
      action: {
        main: '토목기사 + Excel 내역서/적산 실무 감각',
        sub_g12: '공학경제 및 컴퓨터 엑셀 실무 자격증 선행',
        sub_g3: '수량산출·적산 및 공사계약 관련 표준시방서 기초 스터디',
        sub_g4: '기사 취득 및 내역서 적산 실무 포트폴리오로 견적·공무 포지션 공략',
        sub_liberal: '현장 노무 대신 도서·내역서·계약 검토 역량을 발휘하는 포지션'
      },
      warning: {
        main: '발주처와의 설계변경 협의 및 원가 관리를 담당하는 실무 역할',
        sub: '현장 시공 흐름과 본사 원가·계약 관리를 함께 경험하여 사업관리(PM) 역량 축적에 유리'
      },
      tabKey: 'paths',
      subId: 'paths'
    },
    'money_office': {
      badge: '본사 오피스 중심 사업기획 직무 🏢',
      matchReason: '도심 본사 오피스 중심에서 인프라 개발사업 기획 및 민자사업(BTO) 타당성을 검토하는 기획 직무입니다 (단, 사업 초기 현장 실사 및 관계기관 출장 수반 가능).',
      caution: '본사 신입 직접 배치 인원이 매우 제한적이며, 현장 수당이 제외되므로 계약 기본급 위주로 구성됩니다.',
      title: '대형 건설사 [본사 개발기획팀 & 민자사업(BTO)]',
      salary: {
        main: '계약 기본급 4,800만~5,300만 원[2025~2026 업계 참고] (본사 내근 세전 5,000만~5,600만 원 선, 현장수당·경영성과급 별도 · 작성자 추정)',
        sub: '대형 건설사 본사 사업기획팀 & 민자제안본부'
      },
      courses: {
        main: '민간투자사업(BTO/BTL) · 공학경제 · 도시계획',
        sub: '타당성 분석 모델링 및 대형 프로젝트 제안서'
      },
      action: {
        main: '토목기사 + 투자분석/데이터 역량',
        sub_g12: '민자 인프라 사업 뉴스 트렌드 추적 및 경제학 기초',
        sub_g3: '민자사업(PPP/BTO) 구조 분석 및 건설 비즈니스 모델 스터디',
        sub_g4: '기사/어학 요건 충족 후 대형 건설사 본사 기획/수주직군 집중 타깃 지원',
        sub_liberal: '본사 오피스 기반 사업 타당성·제안서 검토 중심 직무 (단, 현장 실사·관계기관 출장 병행 가능)'
      },
      warning: {
        main: '본사 중심 인프라 투자·개발 기획 직무 (사업 초기 현장 실사·출장 여부 확인)',
        sub: '기술 이해도와 사업 타당성 분석 역량을 함께 요구하는 소수 정예 직무'
      },
      tabKey: 'paths',
      subId: 'paths'
    },

    // [4] 평생 전문 기술장인 (master)
    'master_office': {
      badge: '기술사 취득으로 60대 이후에도 지속되는 기술 전문성 📜',
      matchReason: 'MIDAS 수치해석 역량을 쌓아 5~7년 내 기술사(PE) 취득 시 평생 전문직으로 활동할 수 있는 장인 트랙입니다.',
      caution: '신입 시절 방대한 계산서 및 도면 작업으로 야근 빈도가 높으며 초기 연봉 상승폭이 완만합니다.',
      title: '메이저 설계사 [구조부 교량해석 & 지반부 수치해석]',
      salary: {
        main: '신입 기본급 4,200만~4,700만(성과급·OT 별도) → 기술사 보유 책임기술인/임원 단계 시 8,500만~1억+ 선 (기업 규모·직책별 상이, 작성자 추정)',
        sub: '도화·유신·건화 본사 상주 & 기술 전문 커리어 구축'
      },
      courses: {
        main: '구조역학 · 철근콘크리트 · 토질역학 · 전산역학',
        sub: 'MIDAS Civil, GTS NX 등 최고급 수치해석 툴'
      },
      action: {
        main: '토목기사 + MIDAS 튜토리얼 1편 마스터',
        sub_g12: '구조/토질 전공 역학 원리 이해 및 A학점 이상 취득',
        sub_g3: '구조역학·토질역학 심화 이수 및 MIDAS 등 구조해석 소프트웨어 기초 스터디',
        sub_g4: '졸업예정자 기사 취득 및 캡스톤 구조계산서 포트폴리오로 메이저 설계사 지원',
        sub_liberal: '전문 기술 역량을 바탕으로 은퇴 후에도 자문위원 등 유연하게 경력을 이어가는 장인 코스'
      },
      warning: {
        main: '초반 2~3년 야근과 방대한 계산서 검토를 견뎌내면,',
        sub: '구조·지반 수치해석 검토 및 기술사 도장 날인에 따른 법적 책임과 전문성'
      },
      tabKey: 'explorer',
      subId: 'explorer'
    },
    'master_admin': {
      badge: 'SOC 도로·철도망 설계 총괄 사업PM 🛣️',
      matchReason: '국가 간선 도로망·철도망 기본계획 및 설계를 주도하며, 대형 프로젝트 사업PM으로서 종합 기술 역량을 발휘할 수 있는 핵심 전문 부서입니다.',
      caution: '발주처(지자체·공단) 인허가 협의 및 관계 기관 대외 민원 조율 업무가 많아 행정 부담이 큽니다.',
      title: '메이저 설계사 [도로부 · 철도부 총괄 사업PM]',
      salary: {
        main: '신입 기본급 4,200만~4,700만(성과급·OT 별도) → 기술사 보유 총괄PM/임원 단계 시 8,500만~1억+ 선 (기업 규모·성과별 상이, 작성자 추정)',
        sub: '도화 도로부, 유신 도로부, 한국종합기술 PM'
      },
      courses: {
        main: '도로공학 · 철도공학 · 지자체 도시기본계획',
        sub: '거시적 선형 계획 및 국토부·지자체 인허가 협의'
      },
      action: {
        main: '토목기사 + AutoCAD / Civil 3D 완성',
        sub_g12: '국가 철도망/고속도로 기본계획 지도 읽는 눈 기르기',
        sub_g3: '도로공학·철도공학 전공 심화 수강 및 선형 설계(Civil 3D) 기초 실습',
        sub_g4: '졸업예정자 기사 취득 및 도로·철도 사업관리 포트폴리오로 설계사 공채 지원',
        sub_liberal: '노선 계획·인허가 협의·다공종 인터페이스 조율을 수행하는 사업 총괄(PM) 트랙'
      },
      warning: {
        main: '노선 계획과 인허가 협의·다공종 인터페이스를 종합 조율하는 역할',
        sub: '국가 대형 SOC 도로망·철도망 사업에서 공종 간 협업을 이끄는 사업관리(PM) 역량 축적'
      },
      tabKey: 'explorer',
      subId: 'explorer'
    },
    'master_site': {
      badge: '현장 최고 정점에 서는 수석 엔지니어 🎖️',
      matchReason: '풍부한 현장 시공 실무 경력과 기술사 자격을 결합하여 60대 이후에도 감리단장·기술자문위원 등 지속적인 전문직 커리어를 모색할 수 있습니다.',
      caution: '장기적인 지방 현장 체류 경력을 요구하며, 중대재해 발생 시 현장 총괄자로서의 법적 책임이 막중합니다.',
      title: '특수 토목 전문 기술사 & 최고 수석 감리단장',
      salary: {
        main: '신입 4,500만~5,000만 → 시공기술사/현장소장 시 9,000만~1억+ 선 (업계 참고 · 작성자 추정치)',
        sub: '대형 인프라 현장 총괄 소장 및 수석 건설사업관리기술인(감리)'
      },
      courses: {
        main: '특수시공학 · 토목품질관리 · 건설계약법',
        sub: '현장 특수 공법 선정 및 안전 품질 최종 승인'
      },
      action: {
        main: '토목기사 + 건재기/건안기 + 실무 경력',
        sub_g12: '현장 견학 및 시공학 기초 용어 철저 마스터',
        sub_g3: '전공 전 분야 기본기 다지기 및 기술사 장기 로드맵 수립',
        sub_g4: '기사 자격 취득 후 실무 경력 4년(기술사 응시요건) 설계 시작',
        sub_liberal: '현장 실무와 최고 자격을 결합해 은퇴 후에도 전문 경력을 이어가는 진로'
      },
      warning: {
        main: '현장 경험과 최고 권위 자격을 결합한 대체 불가 장인!',
        sub: '실무경력 누적 후 특급기술인으로서 책임감리단장 또는 현장소장 역임'
      },
      tabKey: 'paths',
      subId: 'paths'
    }
  };

  window.setFeedFilter = function(type, val) {
    FEED_STATE[type] = val;
    FEED_STATE.hasInteracted = true;

    // 칩 UI 하이라이트 및 접근성(aria-pressed) 갱신
    const container = document.getElementById('feed-chip-' + type);
    if (container) {
      container.querySelectorAll('.feed-filter-chip').forEach(btn => {
        const isSelected = btn.dataset.val === val;
        btn.setAttribute('aria-pressed', isSelected ? 'true' : 'false');
        if (isSelected) {
          btn.className = 'feed-filter-chip active px-3 py-1.5 rounded-xl text-xs font-bold border transition-all bg-ink-900 text-white border-ink-900 shadow-xs scale-[1.03]';
        } else {
          btn.className = 'feed-filter-chip px-3 py-1.5 rounded-xl text-xs font-bold border transition-all bg-white text-ink-600 border-ink-200 hover:bg-ink-50';
        }
      });
    }

    renderTossFeedCard();
  };

  function renderTossFeedCard() {
    const cardEl = document.getElementById('tossFeedCard');
    if (!cardEl) return;

    // 12대 매트릭스 룩업
    const key = FEED_STATE.value + '_' + FEED_STATE.style;
    const sol = FEED_SOLUTIONS_MAP[key] || FEED_SOLUTIONS_MAP['worklife_office'];

    // 학년/상태에 맞춘 맞춤 액션 팁 동적 추출 (입학 준비생 pre 상태 지원)
    const preDefaultTip = '입학 전 고교 수학(미적분·삼각함수·벡터)과 물리(힘의 평형) 기초를 복습하고, 희망 대학 학과 홈페이지에서 교과과정표(이수체계도)를 확인해 보세요.';
    const actionSub = (FEED_STATE.status === 'pre')
      ? (sol.action.sub_pre || preDefaultTip)
      : (sol.action['sub_' + FEED_STATE.status] || sol.action.sub_g4);

    const noticeEl = document.getElementById('tossFeedRuleNotice');
    const noticeTextEl = document.getElementById('tossFeedRuleNoticeText');
    const statusLabels = { pre: '입학 준비·예비 신입생', g12: '1~2학년·복학', g3: '3학년 준비', g4: '4학년·취준', liberal: '문과·비전공자' };
    const valueLabels = { worklife: '워라밸·정주 여건', money: '초기 고수익·보상', master: '전문 기술장인', pivot: 'IT·금융·안전 피보팅' };
    const styleLabels = { office: '오피스 중심', site: '현장 리더', admin: '공문서·인허가·계약' };
    if (noticeEl && noticeTextEl) {
      if (FEED_STATE.hasInteracted) {
        noticeEl.className = 'mb-3 px-3.5 py-2.5 rounded-xl bg-emerald-50/90 border border-emerald-200 text-xs text-emerald-900 leading-relaxed flex items-start gap-2';
        noticeTextEl.innerHTML = '<strong>선택 조건 반영됨 (' + (statusLabels[FEED_STATE.status] || '') + ' · ' + (valueLabels[FEED_STATE.value] || '') + ' · ' + (styleLabels[FEED_STATE.style] || '') + '):</strong> 선택하신 3가지 조건 조합 규칙에 따라 매칭된 진로 정보입니다.';
      } else {
        noticeEl.className = 'mb-3 px-3.5 py-2.5 rounded-xl bg-amber-50/90 border border-amber-200 text-xs text-amber-900 leading-relaxed flex items-start gap-2';
        noticeTextEl.innerHTML = '<strong>예시 결과 안내 (기본 선택값: 1~2학년 · 워라밸·정주 여건 · 오피스):</strong> 위 1~3번 조건 버튼을 직접 선택하면, 설정된 조건 규칙에 따라 맞춤 추천 결과가 즉시 갱신됩니다.';
      }
    }

    cardEl.innerHTML = `
      <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-3 pb-3 border-b border-ink-100/70">
        <div class="flex items-center gap-2 flex-wrap">
          <span class="px-2.5 py-0.5 rounded-full bg-emerald-50 text-emerald-700 text-xs font-black border border-emerald-200">${sol.badge}</span>
          <span class="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-blue-50 text-blue-800 text-xs font-bold border border-blue-200/70">
            <i class="fa-solid fa-check text-[10px]"></i> 선택 조건 매칭 추천
          </span>
        </div>
        <span class="text-xs text-ink-600 font-medium">선택 조건에 따라 실시간 갱신</span>
      </div>

      <h3 class="text-lg sm:text-xl font-black text-ink-900 leading-snug mb-2.5 break-keep-all break-words">
        ${sol.title}
      </h3>

      <!-- [v4.3 NEW] 추천 매칭 근거 및 현실적 고려사항 안내 박스 -->
      <div class="mb-4 p-3.5 sm:p-4 rounded-2xl bg-ink-50/90 border border-ink-200/70 text-sm leading-relaxed space-y-2">
        <div class="flex items-start gap-2 text-ink-800">
          <i class="fa-solid fa-lightbulb text-amber-500 mt-1 shrink-0"></i>
          <span><strong class="font-bold text-ink-900">추천 매칭 근거:</strong> ${sol.matchReason}</span>
        </div>
        <div class="flex items-start gap-2 text-rose-900 text-sm">
          <i class="fa-solid fa-circle-exclamation text-rose-500 mt-1 shrink-0"></i>
          <span><strong class="font-bold text-rose-950">현실적 고려사항:</strong> ${sol.caution}</span>
        </div>
      </div>

      <div class="grid grid-cols-1 sm:grid-cols-2 gap-3 mb-4 text-sm">
        <!-- 1. 현실 예상 연봉 (2줄 구조화) -->
        <div class="p-3 bg-rose-50/70 border border-rose-100 rounded-xl flex flex-col justify-between min-w-0 overflow-hidden">
          <span class="font-extrabold text-rose-800 block mb-1 shrink-0">💰 현실 예상 연봉</span>
          <div class="leading-snug">
            <p class="text-ink-900 font-extrabold break-keep-all break-words">${sol.salary.main}</p>
            <p class="text-ink-700 font-medium text-xs sm:text-[13px] mt-1 break-keep break-words">${sol.salary.sub}</p>
          </div>
        </div>

        <!-- 2. 수강신청 1순위 전공 (2줄 구조화) -->
        <div class="p-3 bg-brand-50/70 border border-brand-100 rounded-xl flex flex-col justify-between min-w-0 overflow-hidden">
          <span class="font-extrabold text-brand-800 block mb-1 shrink-0">📚 수강신청 1순위 전공</span>
          <div class="leading-snug">
            <p class="text-ink-900 font-extrabold break-keep-all break-words">${sol.courses.main}</p>
            <p class="text-ink-700 font-medium text-xs sm:text-[13px] mt-1 break-keep break-words">${sol.courses.sub}</p>
          </div>
        </div>

        <!-- 3. 핵심 자격증 추천 로드맵 (2줄 구조화 + 학년별 맞춤 팁) -->
        <div class="p-3 bg-emerald-50/70 border border-emerald-100 rounded-xl flex flex-col justify-between min-w-0 overflow-hidden">
          <span class="font-extrabold text-emerald-800 block mb-1 shrink-0">⚡ 핵심 자격증 추천 로드맵</span>
          <div class="leading-snug">
            <p class="text-ink-900 font-extrabold break-keep-all break-words">${sol.action.main}</p>
            <p class="text-ink-700 font-medium text-xs sm:text-[13px] mt-1 break-keep break-words">${actionSub}</p>
          </div>
        </div>

        <!-- 4. 선배의 현실적 조언과 당부 (2줄 구조화) -->
        <div class="p-3 bg-amber-50/70 border border-amber-100 rounded-xl flex flex-col justify-between min-w-0 overflow-hidden">
          <span class="font-extrabold text-amber-800 block mb-1 shrink-0">💡 선배의 현실적 조언과 당부</span>
          <div class="leading-snug">
            <p class="text-ink-900 font-extrabold break-keep-all break-words">${sol.warning.main}</p>
            <p class="text-amber-900 font-medium text-xs sm:text-[13px] mt-1 break-keep break-words">${sol.warning.sub}</p>
          </div>
        </div>
      </div>

      <div class="flex items-center justify-between pt-3 border-t border-ink-100/80">
        <span class="text-xs text-ink-600 font-bold hidden sm:inline">더 자세한 로드맵과 꿀팁이 준비되어 있습니다</span>
        <button onclick="switchMainTab('${sol.tabKey}', '${sol.subId}')" class="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-brand-500 hover:bg-brand-600 text-white text-xs font-bold shadow-soft transition hover:-translate-y-0.5">
          <span>이 진로 심층 분석 리포트 보러 가기</span>
          <i class="fa-solid fa-arrow-right text-[10px]"></i>
        </button>
      </div>
    `;
  }

  /* ==================================================================
   * [TOSS SUITE 2] 학부생 4대 핵심 고민 1초 퀵 내비게이션 (Quick Dilemma Navigator)
   * ================================================================== */
  window.goToDilemma = function(type) {
    if (type === 'money') {
      // 1. 초기 목돈/초봉 극대화: 시공사 진로 및 연봉 수명 곡선으로 안내
      switchMainTab('paths', 'career-lifecycle');
      showQuickToast('💰 [초기 목돈 저축] 대형 종합건설사 및 연봉 수명 곡선으로 이동했습니다.');
    } else if (type === 'location') {
      // 2. 본사·사무실 내근 비중이 높은 설계 직무: 8대 설계 부서 탐색기로 안내
      switchMainTab('explorer', 'explorer');
      showQuickToast('🏢 [본사·사무실 내근 중심] 엔지니어링 8대 핵심 설계 부서로 이동했습니다.');
    } else if (type === 'stability') {
      // 3. 워라밸 & 정년: 공기업/공무원 및 2026 채용 팩트 비교표로 안내
      switchMainTab('prep', 'career-intel');
      showQuickToast('⚖️ [정년 & 워라밸] 취업 준비 탭의 2026 채용 팩트 비교표로 이동했습니다.');
    } else if (type === 'pivoting') {
      // 4. 피보팅/전공 융합: 신산업 다른 분야로 진출하기로 안내
      switchMainTab('paths', 'pivoting-guide');
      showQuickToast('🚀 [탈토 & 피보팅] ConTech · 금융 · 안전 ESG 신산업 트랙으로 이동했습니다.');
    }
  };

  window.showQuickToast = function(msg) {
    let toast = document.getElementById('global-quick-toast');
    if (!toast) {
      toast = document.createElement('div');
      toast.id = 'global-quick-toast';
      toast.className = 'fixed bottom-6 left-1/2 -translate-x-1/2 z-50 px-4 py-2.5 rounded-2xl bg-ink-900/95 text-white text-xs sm:text-sm font-bold shadow-lift backdrop-blur-md flex items-center gap-2 transition-all duration-300 opacity-0 pointer-events-none translate-y-4 border border-white/10';
      document.body.appendChild(toast);
    }
    toast.innerHTML = msg;
    toast.classList.remove('opacity-0', 'pointer-events-none', 'translate-y-4');
    toast.classList.add('opacity-100', 'translate-y-0');

    if (window._toastTimeout) clearTimeout(window._toastTimeout);
    const _plainLen = String(msg || '').replace(/<[^>]*>/g, '').length;
    window._toastTimeout = setTimeout(() => {
      toast.classList.remove('opacity-100', 'translate-y-0');
      toast.classList.add('opacity-0', 'pointer-events-none', 'translate-y-4');
    }, Math.max(2600, Math.min(9000, _plainLen * 70)));
  };

  // 화면을 멈추는 브라우저 경고창(alert) 대신 하단 안내 메시지로 표시
  window._nativeAlert = window.alert;
  window.alert = function(msg) {
    const safe = String(msg == null ? '' : msg)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/\n/g, '<br>');
    if (typeof window.showQuickToast === 'function') window.showQuickToast('<span style="max-width:80vw;display:inline-block;text-align:left;font-weight:600;line-height:1.5">' + safe + '</span>');
    else window._nativeAlert(msg);
  };

  /* ==================================================================
   * [TOSS SUITE 3] 1:1 직무 심층 비교기 (Career Comparison Mode)
   * ================================================================== */
  const VS_MATCHUPS = {
    con_vs_eng: {
      left: {
        title: '🏗️ 시공사 (건설사)',
        salary: '계약 기본급 4,800만~5,300만 원[2025~2026 업계 참고] (현장수당 합산 세전 5,600만~6,400만 원 선, 경영성과급 별도 · 작성자 추정)',
        life: '야근/주말 격주 근무, 전국 현장 숙소 생활',
        work: '현장 공정 관리, 협력업체 노무 지휘, 안전 총괄',
        pros: '현장 숙식 제공으로 높은 초기 시드머니 저축, 실물 완공 성취감',
        pe: '토목기사 (건설안전기사 쌍기사 우대)',
        target: '돈을 가장 빠르게 모으고 싶고, 현장에서 직접 만들어지는 실물 스케일에 피가 끓는 분'
      },
      right: {
        title: '📐 설계사 (엔지니어링)',
        salary: '초봉 4,200만 ~ 4,700만 원 선[2025~2026 업계 참고] (성과급·OT 별도 / 기술사 취득 후 총괄PM·임원 단계 시 8,500만~1억+ 수준 · 작성자 추정)',
        life: '본사 중심 근무(성과품 납품 집중기 제외 시 비교적 규칙적인 출퇴근)',
        work: '도면 캐드(CAD), 수치해석 모델링(MIDAS), 설계보고서',
        pros: '본사 오피스 출퇴근, 기술사(PE) 취득 시 정년 이후에도 기술자문 활약',
        pe: '토목기사 필수, 기술사(구조/지반/도로/상하수도)',
        target: '지방 현장 숙소는 절대 싫고, 컴퓨터 앞에서 기술 역량 쌓으며 평생 전문가로 롱런할 분'
      },
      verdict: '초기 5년간 압도적 목돈을 모으려면 "시공사", 본사에서 기술 자산을 쌓아 정년 이후에도 롱런하려면 "설계사"!'
    },
    pub_vs_con: {
      left: {
        title: '🏛️ SOC 공기업 (수자원/도로/LH)',
        salary: 'ALIO 신입 초임 합계(대졸 사무직 표준 산정, 2025 결산→2026 예산): 한국도로공사 4,236.9만→4,385만 원 · LH 4,118.4만→4,218.4만 원 (토목 채용공고상 신입/인턴 처우 및 2년차 이후 경영평가 성과급 별도)',
        life: '비교적 규칙적인 근무 환경(풍수해/제설 등 재난 대응 및 당직 존재), 권역별/전국 순환근무',
        work: '인프라 사업 발주, 인허가 감독, 공문서 행정',
        pros: '법정보장 60세 정년, 국민연금 및 퇴직연금 적용, 공공기관 복지 인프라',
        pe: 'NCS 전공필기 + 토목기사 + 한국사/어학 가점',
        target: '돈보다 법정 정년 기반 고용 안정성과 예측 가능한 일과를 가장 선호하는 분 (비상근무·당직 분리 인지)'
      },
      right: {
        title: '🏗️ 대형 종합건설사',
        salary: '계약 기본급 4,800만~5,300만 원[2025~2026 업계 참고] + 현장수당 합산 세전 총보상 5,600만~6,400만 원 선(경영성과급 별도 · 작성자 추정)',
        life: '현장 일정 맞추기 위한 고강도 몰입 근무',
        work: '실제 흙 파고 콘크리트 치는 현장 총괄',
        pros: '현장 숙식 무료 제공을 활용해 20대 초반 시드머니를 가장 공격적으로 모을 수 있는 환경',
        pe: '토목기사 (건설안전기사 쌍기사 우대)',
        target: '정년보다 당장의 현금 파워로 30대 초반 내 집 마련과 공격적 투자를 원하는 분'
      },
      verdict: '본사/지사 순환 및 당직·비상근무를 감수하더라도 예측 가능한 삶을 선호한다면 "공기업", 전국 현장 체류와 초기 집중 근무를 통해 빠른 자산 형성과 현장 총괄 역량을 원한다면 "시공사"!'
    },
    str_vs_road: {
      left: {
        title: '📐 구조설계부 (MIDAS Civil)',
        salary: '신입 기본급 4,200만~4,700만 원(성과급·OT 별도)[2025~2026 업계 참고] → 기술사 보유 책임기술인 도달 시 8,500만~1억+ 선 (기업 규모·직책별 상이, 작성자 추정)',
        life: '납품 마감(공기) 시기 고강도 야근 발생',
        work: '교량/구조물 유한요소해석, 내진설계, 계산서 작성',
        pros: '구조기술사의 높은 전문 희소성과 주요 구조물 구조안전 확인 참여 권한',
        pe: '토목구조기술사 (높은 역학·수치해석 전문성 요구)',
        target: '역학 계산과 3D 유한요소 수치해석을 깊이 있게 다루며 구조 안전성 검토 전문성을 쌓고 싶은 분'
      },
      right: {
        title: '🛣️ 도로및공항부 (설계사 메인)',
        salary: '신입 기본급 4,200만~4,700만 원(성과급·OT 별도)[2025~2026 업계 참고] → 총괄PM/임원 단계 시 8,500만~1억+ 선 (기업 규모·직책별 상이, 작성자 추정)',
        life: '상대적으로 안정적인 프로젝트 호흡',
        work: '노선 선형 계획, 토공량 계산, 종횡단면도 설계',
        pros: '대형 국책 도로망 사업 수주 기반으로, 다공종 인터페이스 조율 및 사업관리(PM) 경험 폭이 넓은 부서',
        pe: '도로및공항기술사, 토목기사',
        target: '세부 부재 단면 계산보다 전체 노선 선형 계획과 다공종 인터페이스 조율·사업관리(PM)를 선호하는 분'
      },
      verdict: '정밀 구조해석·내진설계 등 깊이 있는 해석 전문성을 추구한다면 "구조부", 노선 계획·인허가 조율·다공종 사업관리(PM)를 선호한다면 "도로부"!'
    },
    pf_vs_safe: {
      left: {
        title: '🏢 부동산 PF & 인프라 대체투자',
        salary: '초봉 5,000만 ~ 6,500만 (시공사 개발사업본부, 신탁사 기술실사 대안 · 작성자 추정치)',
        life: '여의도 증권가/자산운용사 근무, 딜(Deal) 마감 시 몰입',
        work: '사업성 분석, 시공사 개발사업 및 신탁사 기술실사',
        pros: '자본시장의 거대한 돈줄을 쥐는 고수익 금융 커리어',
        pe: '투자자산운용사 + 도면 해독력',
        target: '공학도지만 숫자, 돈, 자본시장, 부동산 가치 평가에 가슴이 뛰는 분'
      },
      right: {
        title: '🛡️ 대기업 건설안전 & ESG팀',
        salary: '초봉 5,500만 ~ 6,500만 (대기업 공고·복지 동등 기준 · 작성자 추정치)',
        life: '안전보건 관리 강화로 조직 내 역할 확대 (현장 안전관리직의 조기 출근·순회점검 vs 본사 안전기획 근무조건 구분 확인 필요)',
        work: '안전 매뉴얼 기획, 위험성평가, ESG 지속가능경영',
        pros: '고난도 수치 계산 대비 법규·매뉴얼 체계 중심, 기업 안전보건 핵심 인력',
        pe: '건설안전기사 또는 산업안전기사 (또는 산안법 시행령 별표 4 안전 관련 학위 등 인정 경로)',
        target: '수식 계산보다 법규 검토·위험성평가·현장 안전보건 체계 관리에 강점이 있는 분'
      },
      verdict: '사업성 검토·기술실사 등 부동산·인프라 투자 금융 직무를 희망한다면 "부동산 개발/PF", 산업안전보건 법규·위험성평가·안전보건체계 관리를 중시한다면 "안전/ESG" (현장 안전직과 본사 기획직의 근무조건 차이 확인 필수)!'
    }
  };

  window.openVSModal = function(matchKey) {
    window._lastActiveVSElement = document.activeElement;
    const modal = document.getElementById('vs-modal');
    if (modal) {
      modal.classList.remove('hidden');
      if (typeof window.pushActiveModal === 'function') {
        window.pushActiveModal('vs-modal', window.closeVSModal);
      }
      renderVSMatch(matchKey || 'con_vs_eng');
      const _vClose = modal.querySelector('button');
      if (_vClose) setTimeout(() => _vClose.focus(), 50);
    }
  };

  window.closeVSModal = function() {
    const modal = document.getElementById('vs-modal');
    if (modal) modal.classList.add('hidden');
    if (typeof window.removeActiveModal === 'function') {
      window.removeActiveModal('vs-modal');
    }
    if (window._lastActiveVSElement && typeof window._lastActiveVSElement.focus === 'function') {
      window._lastActiveVSElement.focus();
      window._lastActiveVSElement = null;
    }
  };


  /* ==================================================================
   * [v9.4 NEW] 10대 진로·직무 원자 프로필 & 맞춤 직접 비교기 (Custom Comparator)
   * ================================================================== */
  const CAREER_PROFILES = {
    con: {
      key: 'con',
      name: '시공사 (대형 종합건설사)',
      icon: '🏗️',
      work: '현장 공정·품질·안전 총괄 관리, 협력업체 노무 지휘, 시공계획서 작성 및 기성 정산',
      env: '전국 현장 숙소 체류, 야근/주말 격주 근무, 현장 중심(80% 이상)',
      courses: '철근콘크리트공학, 토질역학, 건설시공학, 공정관리',
      prep: '토목기사(필수), 건설안전기사(쌍기사 우대), 한국산업인력공단 실기',
      conditions: '시평 순위(10대 건설사 여부), 현장 수당 및 복지, 지방 파견 주기',
      target: '초기 5년간 공격적으로 목돈(시드머니)을 모으고 실물 스케일 현장을 총괄하고 싶은 분'
    },
    eng: {
      key: 'eng',
      name: '설계사 (종합 엔지니어링)',
      icon: '📐',
      work: '인프라 타당성 검토, 수치해석 모델링(MIDAS), 전산 구조 계산, 3D CAD/BIM 도면 납품',
      env: '수도권 본사 오피스 상주(90% 이상), 정시 출퇴근(납품 마감 집중기 집중 야근)',
      courses: '응용역학, 구조역학, 철근콘크리트, 전산구조해석',
      prep: '토목기사 필수, 학점 및 역학 기본기, MIDAS/CAD 사용 경험',
      conditions: '기술사(PE) 자격 수당, 부서별(구조/도로/지반/수자원) 업무 강도 차이',
      target: '현장 숙소 생활을 피하고, 수도권 본사에서 전산 모델링 기술 자산을 쌓아 롱런할 분'
    },
    pub: {
      key: 'pub',
      name: 'SOC 공기업 (도로공사/LH/수자원)',
      icon: '🏛️',
      work: '국가 인프라 사업 기획·발주, 설계·시공사 감독 관리, 공문서 행정 및 정책 집행',
      env: '본사/지사 권역별 순환근무, 규칙적인 워라밸, 재난 발생 시 비상대기',
      courses: '토목공학 전반, 토목계획학, 수문학, 도로공학',
      prep: 'NCS 직업기초능력 + 토목 전공필기, 토목기사, 한국사 1급, 토익 750+',
      conditions: '순환 주기(2~3년), 본사 소재지(김천/진주/대전 등), 기관별 고유 사업 영역',
      target: '높은 초봉보다는 법정보장 60세 정년과 고용 안정성, 공공 복지를 최우선하는 분'
    },
    gov: {
      key: 'gov',
      name: '공무원 (국가직 / 지방직 토목직)',
      icon: '📜',
      work: '인프라 인허가 행정, 지자체 도로·하천 정비 사업 관리, 재난안전 관리 총괄',
      env: '시·군·구청 및 국토부 상주, 법정 정년 보장, 풍수해/제설 비상근무',
      courses: '응용역학, 측량학, 수리수문학, 토목시공학',
      prep: '공무원 시험 5과목(국어/영어/한국사/응용역학/토목설계) + 기사 가산점 5%',
      conditions: '국가직(세종/전국 순환) vs 지방직(연고지 정착), 진급 적체 여부',
      target: '연고지 중심 안정적인 정착과 국민을 위한 공직 사명감을 중시하는 분'
    },
    safe: {
      key: 'safe',
      name: '건설사업관리(CM) & 안전진단',
      icon: '🛡️',
      work: '시공 현장 품질·안전 감리 감독, 공정 준수 점검, 노후 구조물 정밀안전진단',
      env: '현장 감리단 사무실 상주 또는 점검 출장, 시공사 대비 상대적으로 규칙적인 일과',
      courses: '건설관리학, 비파괴검사, 구조역학, 시설물유지관리학',
      prep: '안전관리자 선임(산안법 시행령 별표 4: 건설안전·산업안전기사 또는 안전 관련 학위 등 인정 경로) / 진단기관 기술인력(시설물안전법 시행령 별표 11: 토목기사 등 + 등록분야·기술등급·법정 교육 확인, 쌍기사 우대)',
      conditions: '감리비 기준 및 현장 상주 여부, 기술자 등급(특급기술인) 도달 기간',
      target: '시공사의 고강도 야근을 피하면서 현장 관리 경험과 안전 전문성을 쌓고 싶은 분'
    },
    str: {
      key: 'str',
      name: '구조설계부 (교량·특수구조)',
      icon: '🌉',
      work: 'MIDAS Civil 활용 교량 3D 해석, 단면 산정, 내진 설계, 가설 단계별 해석',
      env: '수도권 본사 오피스 근무, 역학 모델링 집중, 도면 검토',
      courses: '응용역학, 구조역학, 동역학, 프리스트레스트콘크리트(PSC)',
      prep: '역학 A학점 이상, MIDAS Civil 튜토리얼 실습, 구조기술사 목표',
      conditions: '설계 난이도 높은 만큼 기술적 자부심 및 이직/기술사 메리트 최고',
      target: '수학·역학 문제 해결에 흥미가 깊고 토목의 꽃인 대형 교량을 직접 설계하고 싶은 분'
    },
    road: {
      key: 'road',
      name: '도로부 (노선·선형 계획)',
      icon: '🛣️',
      work: 'Civil 3D 활용 지형 분석, 최적 평면/종단 선형 확정, 토공량 산정, 종합 PM',
      env: '수도권 본사 근무, 유관 부서(구조/지반/배수) 협의 및 발주처 미팅 빈번',
      courses: '도로공학, 측량학, 토목계획학, 교통공학',
      prep: 'Civil 3D/AutoCAD 활용 능력, 측량기사, 팀워크 및 조율 역량',
      conditions: '설계사 내 가장 큰 부서이자 PM 진출 기회 최다, 납품 마감기 야근',
      target: '넓은 시야로 전체 프로젝트를 조율하는 종합 PM(사업총괄)으로 성장하고 싶은 분'
    },
    water: {
      key: 'water',
      name: '수자원부 (하천·댐·방재)',
      icon: '🌧️',
      work: '수문 통계 해석, HEC-RAS 등 유출 해석, 하천기본계획 수립, 도심 침수 방재 설계',
      env: '수도권 본사 오피스 근무, 지방 하천 현장답사 및 유량 측정 출장 병행',
      courses: '수리학, 수문학, 하천공학, 상하수도공학',
      prep: '수리학 학점, HEC-RAS 수치모형 이해, 기후변화 방재 지식',
      conditions: '국가 하천 정비 및 기후변화 홍수 대책으로 지속적 안정 수요',
      target: '기후변화와 도시 침수 문제를 해결하는 물환경 엔지니어로 성장하고 싶은 분'
    },
    geo: {
      key: 'geo',
      name: '지반부 (토질·기초·터널)',
      icon: '⛰️',
      work: '지반 시추 주상도 분석, 사면안정 해석, 흙막이 가시설 및 말뚝 기초 지지력 계산',
      env: '수도권 본사 해석 작업 및 시추 조사 현장 출장 병행',
      courses: '토질역학, 기초공학, 암반공학, 지반공학',
      prep: '토질역학 탄탄한 기본기, 지반기술사 지향, 수치해석 툴 학습',
      conditions: '건축·토목 모든 공사 필수 착공 요소로 불황기 방어력 우수',
      target: '땅속 미지의 지반 불확실성을 과학적으로 규명하고 기초 안전을 책임지고 싶은 분'
    },
    pf: {
      key: 'pf',
      name: '부동산개발 / 건설금융(PF)',
      icon: '🏢',
      work: '시공 타당성 분석, 공사비 원가 검토, 개발 사업 인허가 및 금융 구조화 조율',
      env: '여의도·강남 오피스 상주, 금융기관·시행사 미팅 다수',
      courses: '건설경제학, 프로젝트파이낸싱, 도시계획, 공정관리',
      prep: '토목 지식 + 투자자산운용사, 부동산 개발론, 재무제표 분석',
      conditions: '초기 금융권 인센티브 고수익 가능, 부동산 경기 변동성 민감',
      target: '공학 기술을 넘어 자본과 금융의 힘으로 대규모 부동산 개발 사업을 주도하고 싶은 분'
    }
  };

  window.CAREER_PROFILES = CAREER_PROFILES;
  window.saveTargetCareer = function(trackKey) {
    if (!trackKey || !CAREER_PROFILES[trackKey]) return;
    const profile = CAREER_PROFILES[trackKey];
    safeStorage.setItem('civil_nav_target_career', trackKey);
    if (typeof showToast === 'function') {
      showToast('⭐ [' + profile.name + '] 진로가 관심 진로로 저장되었습니다!');
    } else {
      alert('⭐ [' + profile.name + '] 진로가 관심 진로로 저장되었습니다!');
    }
  };

  window.renderCustomVS = function(selectedA, selectedB) {
    ['con_vs_eng', 'pub_vs_con', 'str_vs_road', 'pf_vs_safe'].forEach(k => {
      const btn = document.getElementById('vs-btn-' + k);
      if (btn) btn.className = 'vs-match-btn p-2 rounded-xl border border-ink-100 bg-white text-ink-600 hover:bg-ink-50 font-bold';
    });
    const customBtn = document.getElementById('vs-btn-custom');
    if (customBtn) customBtn.className = 'vs-match-btn col-span-2 sm:col-span-1 p-2 rounded-xl border border-indigo-300 bg-indigo-600 text-white font-extrabold shadow-xs';

    const contentBox = document.getElementById('vsMatchContent');
    if (!contentBox) return;

    const trackKeys = Object.keys(CAREER_PROFILES);
    const keyA = selectedA || 'eng';
    const keyB = selectedB || 'pub';

    const pA = CAREER_PROFILES[keyA];
    const pB = CAREER_PROFILES[keyB];

    const optsA = trackKeys.map(k => `<option value="${k}" ${k === keyA ? 'selected' : ''}>${CAREER_PROFILES[k].name}</option>`).join('');
    const optsB = trackKeys.map(k => `<option value="${k}" ${k === keyB ? 'selected' : ''}>${CAREER_PROFILES[k].name}</option>`).join('');

    contentBox.innerHTML = `
      <!-- 선택기 -->
      <div class="p-3.5 rounded-2xl bg-indigo-50/70 border border-indigo-200/80 mb-4">
        <div class="font-extrabold text-xs text-indigo-950 mb-2 flex items-center gap-1.5">
          <span>🎯 내가 고른 진로 직접 비교하기</span>
          <span class="text-[11px] font-normal text-indigo-700">(원하는 2개 분야를 선택하세요)</span>
        </div>
        <div class="grid grid-cols-1 sm:grid-cols-2 gap-2.5 items-center">
          <div>
            <label for="custom-vs-select-a" class="block text-[11px] font-bold text-ink-600 mb-1">진로 A</label>
            <select id="custom-vs-select-a" onchange="updateCustomVSComparison()" class="w-full text-xs font-bold p-2 rounded-xl border border-ink-200 bg-white text-ink-900 focus:ring-2 focus:ring-indigo-500 focus:outline-none">
              ${optsA}
            </select>
          </div>
          <div>
            <label for="custom-vs-select-b" class="block text-[11px] font-bold text-ink-600 mb-1">진로 B</label>
            <select id="custom-vs-select-b" onchange="updateCustomVSComparison()" class="w-full text-xs font-bold p-2 rounded-xl border border-ink-200 bg-white text-ink-900 focus:ring-2 focus:ring-indigo-500 focus:outline-none">
              ${optsB}
            </select>
          </div>
        </div>
      </div>

      <!-- 진로 A & B 요약 헤더 카드 (Feedback 14, 15) -->
      <div class="grid grid-cols-1 sm:grid-cols-2 gap-3 mb-3">
        <div class="p-3.5 rounded-2xl bg-ink-50/80 border border-ink-200/80 flex items-center justify-between gap-2 shadow-2xs">
          <div class="flex items-center gap-2 min-w-0">
            <span class="text-xs px-2 py-0.5 rounded-md bg-white text-brand-700 font-extrabold border border-ink-200 shrink-0">진로 A</span>
            <h4 class="text-sm sm:text-base font-extrabold text-ink-900 truncate">${pA.name}</h4>
          </div>
          <button type="button" onclick="saveTargetCareer('${keyA}')" class="shrink-0 px-2.5 py-1 rounded-xl bg-white hover:bg-brand-50 text-brand-700 text-xs font-bold border border-brand-200 cursor-pointer shadow-2xs">
            ⭐ 저장
          </button>
        </div>
        <div class="p-3.5 rounded-2xl bg-brand-50/60 border border-brand-200 flex items-center justify-between gap-2 shadow-2xs">
          <div class="flex items-center gap-2 min-w-0">
            <span class="text-xs px-2 py-0.5 rounded-md bg-white text-indigo-700 font-extrabold border border-brand-200 shrink-0">진로 B</span>
            <h4 class="text-sm sm:text-base font-extrabold text-brand-950 truncate">${pB.name}</h4>
          </div>
          <button type="button" onclick="saveTargetCareer('${keyB}')" class="shrink-0 px-2.5 py-1 rounded-xl bg-white hover:bg-brand-100 text-brand-700 text-xs font-bold border border-brand-200 cursor-pointer shadow-2xs">
            ⭐ 저장
          </button>
        </div>
      </div>

      <!-- 5대 기준 1:1 대조 행 (각 항목별 높이 일치 & 모바일 직관적 순차 배치 & font-mono 제거) -->
      <div class="space-y-3">
        <!-- 1. 주요 업무 -->
        <div class="rounded-2xl border border-ink-100 bg-white p-3.5 sm:p-4 shadow-2xs">
          <strong class="text-xs sm:text-[13px] font-black text-ink-900 block mb-2.5 pb-1.5 border-b border-ink-100/70">
            💼 1. 주요 업무
          </strong>
          <div class="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs sm:text-[13px]">
            <div class="p-3 rounded-xl bg-ink-50/60 border border-ink-100 flex flex-col justify-start">
              <span class="text-2xs font-extrabold text-ink-500 mb-1 flex items-center gap-1">
                <span class="h-1.5 w-1.5 rounded-full bg-brand-500"></span>
                <span>진로 A · ${pA.name}</span>
              </span>
              <p class="text-ink-800 leading-relaxed break-keep">${pA.work}</p>
            </div>
            <div class="p-3 rounded-xl bg-brand-50/40 border border-brand-100 flex flex-col justify-start">
              <span class="text-2xs font-extrabold text-brand-700 mb-1 flex items-center gap-1">
                <span class="h-1.5 w-1.5 rounded-full bg-indigo-500"></span>
                <span>진로 B · ${pB.name}</span>
              </span>
              <p class="text-ink-800 leading-relaxed break-keep">${pB.work}</p>
            </div>
          </div>
        </div>

        <!-- 2. 근무 환경 -->
        <div class="rounded-2xl border border-ink-100 bg-white p-3.5 sm:p-4 shadow-2xs">
          <strong class="text-xs sm:text-[13px] font-black text-ink-900 block mb-2.5 pb-1.5 border-b border-ink-100/70">
            🏢 2. 근무 환경
          </strong>
          <div class="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs sm:text-[13px]">
            <div class="p-3 rounded-xl bg-ink-50/60 border border-ink-100 flex flex-col justify-start">
              <span class="text-2xs font-extrabold text-ink-500 mb-1 flex items-center gap-1">
                <span class="h-1.5 w-1.5 rounded-full bg-brand-500"></span>
                <span>진로 A · ${pA.name}</span>
              </span>
              <p class="text-ink-800 leading-relaxed break-keep">${pA.env}</p>
            </div>
            <div class="p-3 rounded-xl bg-brand-50/40 border border-brand-100 flex flex-col justify-start">
              <span class="text-2xs font-extrabold text-brand-700 mb-1 flex items-center gap-1">
                <span class="h-1.5 w-1.5 rounded-full bg-indigo-500"></span>
                <span>진로 B · ${pB.name}</span>
              </span>
              <p class="text-ink-800 leading-relaxed break-keep">${pB.env}</p>
            </div>
          </div>
        </div>

        <!-- 3. 관련 전공/수업 -->
        <div class="rounded-2xl border border-ink-100 bg-white p-3.5 sm:p-4 shadow-2xs">
          <strong class="text-xs sm:text-[13px] font-black text-ink-900 block mb-2.5 pb-1.5 border-b border-ink-100/70">
            📚 3. 관련 전공/수업
          </strong>
          <div class="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs sm:text-[13px]">
            <div class="p-3 rounded-xl bg-ink-50/60 border border-ink-100 flex flex-col justify-start">
              <span class="text-2xs font-extrabold text-ink-500 mb-1 flex items-center gap-1">
                <span class="h-1.5 w-1.5 rounded-full bg-brand-500"></span>
                <span>진로 A · ${pA.name}</span>
              </span>
              <p class="text-ink-800 leading-relaxed break-keep">${pA.courses}</p>
            </div>
            <div class="p-3 rounded-xl bg-brand-50/40 border border-brand-100 flex flex-col justify-start">
              <span class="text-2xs font-extrabold text-brand-700 mb-1 flex items-center gap-1">
                <span class="h-1.5 w-1.5 rounded-full bg-indigo-500"></span>
                <span>진로 B · ${pB.name}</span>
              </span>
              <p class="text-ink-800 leading-relaxed break-keep">${pB.courses}</p>
            </div>
          </div>
        </div>

        <!-- 4. 준비할 것 -->
        <div class="rounded-2xl border border-ink-100 bg-white p-3.5 sm:p-4 shadow-2xs">
          <strong class="text-xs sm:text-[13px] font-black text-ink-900 block mb-2.5 pb-1.5 border-b border-ink-100/70">
            📝 4. 준비할 것
          </strong>
          <div class="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs sm:text-[13px]">
            <div class="p-3 rounded-xl bg-ink-50/60 border border-ink-100 flex flex-col justify-start">
              <span class="text-2xs font-extrabold text-ink-500 mb-1 flex items-center gap-1">
                <span class="h-1.5 w-1.5 rounded-full bg-brand-500"></span>
                <span>진로 A · ${pA.name}</span>
              </span>
              <p class="text-ink-800 leading-relaxed break-keep">${pA.prep}</p>
            </div>
            <div class="p-3 rounded-xl bg-brand-50/40 border border-brand-100 flex flex-col justify-start">
              <span class="text-2xs font-extrabold text-brand-700 mb-1 flex items-center gap-1">
                <span class="h-1.5 w-1.5 rounded-full bg-indigo-500"></span>
                <span>진로 B · ${pB.name}</span>
              </span>
              <p class="text-ink-800 leading-relaxed break-keep">${pB.prep}</p>
            </div>
          </div>
        </div>

        <!-- 5. 확인할 조건 -->
        <div class="rounded-2xl border border-ink-100 bg-white p-3.5 sm:p-4 shadow-2xs">
          <strong class="text-xs sm:text-[13px] font-black text-ink-900 block mb-2.5 pb-1.5 border-b border-ink-100/70">
            🔍 5. 확인할 조건
          </strong>
          <div class="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs sm:text-[13px]">
            <div class="p-3 rounded-xl bg-ink-50/60 border border-ink-100 flex flex-col justify-start">
              <span class="text-2xs font-extrabold text-ink-500 mb-1 flex items-center gap-1">
                <span class="h-1.5 w-1.5 rounded-full bg-brand-500"></span>
                <span>진로 A · ${pA.name}</span>
              </span>
              <p class="text-ink-800 leading-relaxed break-keep">${pA.conditions}</p>
            </div>
            <div class="p-3 rounded-xl bg-brand-50/40 border border-brand-100 flex flex-col justify-start">
              <span class="text-2xs font-extrabold text-brand-700 mb-1 flex items-center gap-1">
                <span class="h-1.5 w-1.5 rounded-full bg-indigo-500"></span>
                <span>진로 B · ${pB.name}</span>
              </span>
              <p class="text-ink-800 leading-relaxed break-keep">${pB.conditions}</p>
            </div>
          </div>
        </div>
      </div>

      <!-- 준비 계획 이동 CTA 바 -->
      <div class="p-3.5 bg-ink-900 text-white rounded-2xl flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 shadow-soft">
        <div class="text-xs">
          <strong class="text-brand-400 block font-bold mb-0.5">준비 방향을 정하셨나요?</strong>
          <span>선택한 진로에 맞춰 이번 주 할 일 체크리스트를 바로 생성하고 실천하세요.</span>
        </div>
        <a href="#/careers/paths#action-planner" onclick="closeVSModal()" class="shrink-0 px-3.5 py-2 rounded-xl bg-brand-500 hover:bg-brand-600 text-white font-extrabold text-xs transition text-center shadow-2xs">
          📝 내 준비 계획 만들기 &rarr;
        </a>
      </div>
    `;
  };

  window.updateCustomVSComparison = function() {
    const sA = document.getElementById('custom-vs-select-a');
    const sB = document.getElementById('custom-vs-select-b');
    const valA = sA ? sA.value : 'eng';
    const valB = sB ? sB.value : 'pub';
    renderCustomVS(valA, valB);
  };

  window.renderVSMatch = function(matchKey) {
    const data = VS_MATCHUPS[matchKey];
    if (!data) return;

    // 탭 버튼 스타일
    ['con_vs_eng', 'pub_vs_con', 'str_vs_road', 'pf_vs_safe'].forEach(k => {
      const btn = document.getElementById('vs-btn-' + k);
      if (btn) {
        if (k === matchKey) {
          btn.className = 'vs-match-btn p-2 rounded-xl border border-brand-300 bg-brand-50 text-brand-700 font-extrabold shadow-xs';
        } else {
          btn.className = 'vs-match-btn p-2 rounded-xl border border-ink-100 bg-white text-ink-600 hover:bg-ink-50 font-bold';
        }
      }
    });
    const customBtn = document.getElementById('vs-btn-custom');
    if (customBtn) customBtn.className = 'vs-match-btn col-span-2 sm:col-span-1 p-2 rounded-xl border border-indigo-200 bg-white text-indigo-700 hover:bg-indigo-50 font-bold';

    const contentBox = document.getElementById('vsMatchContent');
    if (!contentBox) return;

    contentBox.innerHTML = `
      <div class="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
        <!-- LEFT -->
        <div class="rounded-2xl p-4 bg-ink-50/80 border border-ink-100">
          <h4 class="text-sm font-extrabold text-ink-900 pb-2 mb-2.5 border-b border-ink-200/70 flex items-center justify-between">
            <span>${data.left.title}</span>
            <span class="text-[10px] px-2 py-0.5 rounded bg-white text-brand-600 font-bold border border-ink-100">Option A</span>
          </h4>
          <ul class="space-y-2 text-xs">
            <li><strong class="text-ink-900">💵 연봉:</strong> <span class="text-ink-700">${data.left.salary}</span></li>
            <li><strong class="text-ink-900">🌙 라이프:</strong> <span class="text-ink-700">${data.left.life}</span></li>
            <li><strong class="text-ink-900">💼 핵심업무:</strong> <span class="text-ink-700">${data.left.work}</span></li>
            <li><strong class="text-ink-900">⭐ 핵심매력:</strong> <span class="text-ink-700">${data.left.pros}</span></li>
            <li class="pt-1 text-ink-500 bg-white p-2 rounded-lg border border-ink-100/60">👉 <strong>추천대상:</strong> ${data.left.target}</li>
          </ul>
        </div>

        <!-- RIGHT -->
        <div class="rounded-2xl p-4 bg-brand-50/60 border border-brand-100">
          <h4 class="text-sm font-extrabold text-brand-900 pb-2 mb-2.5 border-b border-brand-200/70 flex items-center justify-between">
            <span>${data.right.title}</span>
            <span class="text-[10px] px-2 py-0.5 rounded bg-white text-brand-600 font-bold border border-brand-100">Option B</span>
          </h4>
          <ul class="space-y-2 text-xs">
            <li><strong class="text-ink-900">💵 연봉:</strong> <span class="text-ink-700">${data.right.salary}</span></li>
            <li><strong class="text-ink-900">🌙 라이프:</strong> <span class="text-ink-700">${data.right.life}</span></li>
            <li><strong class="text-ink-900">💼 핵심업무:</strong> <span class="text-ink-700">${data.right.work}</span></li>
            <li><strong class="text-ink-900">⭐ 핵심매력:</strong> <span class="text-ink-700">${data.right.pros}</span></li>
            <li class="pt-1 text-ink-500 bg-white p-2 rounded-lg border border-brand-100/60">👉 <strong>추천대상:</strong> ${data.right.target}</li>
          </ul>
        </div>
      </div>

      <!-- 판정 박스 -->
      <div class="p-3.5 bg-ink-900 text-white rounded-2xl text-xs sm:text-[13px] font-semibold flex items-center gap-3 shadow-soft">
        <span class="text-xl">⚖️</span>
        <div>
          <span class="text-[10px] font-extrabold text-brand-400 uppercase block tracking-wider">Senior's Verdict · 선배의 3줄 판정</span>
          <p class="leading-relaxed mt-0.5">${data.verdict}</p>
        </div>
      </div>
    `;
  };

  /* ------------------------------------------------------------------
   * 0-B. 마스터 탭 뷰 스위처 (Master Tab View Switcher)
   * ------------------------------------------------------------------ */
  /* ------------------------------------------------------------------
   * [v7.1 ENGINE] 홈 포털 격리, 인-페이지 정밀 스크롤, 라우터 방어 & 동선 안정화
   * ------------------------------------------------------------------ */
  const TAB_SECTIONS_MAP = {
    careers: ['paths', 'explorer', 'career-lifecycle', 'lifelong-career-guide', 'pivoting-guide', 'hitech-infra-track'],
    prep: ['spec-checklist', 'career-intel', 'interview-cheatsheet', 'civil-pe-planner', 'official-bookmarks-map', 'situational-interview-guide', 'future-tech-interview'],
    learn: ['course-portfolio-guide', 'grad-school-guide', 'software-mini-templates'],
    grade: ['grade-guide-section', 'senior-roadmap', 'military-bridge-guide'],
    // 하위 호환성 키 매핑
    paths: ['paths', 'explorer', 'career-lifecycle', 'lifelong-career-guide', 'pivoting-guide'],
    explorer: ['explorer'],
    archive: ['course-portfolio-guide', 'interview-cheatsheet', 'lifelong-career-guide']
  };

  const ALL_SECTION_IDS = [
    'paths',
    'explorer',
    'action-planner',
    'career-lifecycle',
    'lifelong-career-guide',
    'pivoting-guide',
    'spec-checklist',
    'career-intel',
    'interview-cheatsheet',
    'course-portfolio-guide',
    'practical-exam-section',
    'grad-school-guide',
    'grade-guide-section',
    'senior-roadmap',
    'calc-practice-section',
    'exam-guide-section',
    'starter-basics-section',
    'jobprep-docs-section',
    'first-job-section',
    'closing-cta-section'
  ];

  window.toggleHeroSuite = function() {
    const content = document.getElementById('heroSuiteContent');
    const text = document.getElementById('toggleHeroSuiteText');
    const icon = document.getElementById('toggleHeroSuiteIcon');
    const btn = document.getElementById('toggleHeroSuiteBtn');
    if (!content || !text || !icon) return;
    const isHidden = content.classList.contains('hidden');
    if (isHidden) {
      content.classList.remove('hidden');
      if (btn && typeof btn.setAttribute === 'function') btn.setAttribute('aria-expanded', 'true');
      text.innerText = '진로 찾기 접기';
      icon.className = 'fa-solid fa-chevron-up text-[10px] transition-transform duration-200';
    } else {
      content.classList.add('hidden');
      if (btn && typeof btn.setAttribute === 'function') btn.setAttribute('aria-expanded', 'false');
      text.innerText = '내 상황에 맞는 진로 찾기 펼치기';
      icon.className = 'fa-solid fa-chevron-down text-[10px] transition-transform duration-200';
    }
  };

  window.toggleAllCardFacts = function() {
    const details = document.querySelectorAll('#paths article details');
    if (!details.length) return;
    const anyClosed = Array.from(details).some(d => !d.open);
    details.forEach(d => d.open = anyClosed);
    const btn = document.getElementById('toggleAllFactsBtn');
    if (btn && typeof btn.setAttribute === 'function') btn.setAttribute('aria-expanded', anyClosed ? 'true' : 'false');
    const textEl = document.getElementById('toggleAllFactsText');
    if (textEl) {
      textEl.innerText = anyClosed ? '💡 업계 실무 참고사항 전체 접기' : '💡 업계 실무 참고사항 전체 펼치기';
    }
  };

  function checkPrepSubTabAndSwitch(el) {
    if (!el) return false;
    const prepIntel = document.getElementById('prep-intel');
    if (prepIntel && typeof prepIntel.contains === 'function' && prepIntel.contains(el) && prepIntel.classList && prepIntel.classList.contains('hidden')) {
      if (typeof window !== 'undefined') window.location.hash = '#/prep/intel';
      return true;
    }
    const prepInterview = document.getElementById('prep-interview');
    if (prepInterview && typeof prepInterview.contains === 'function' && prepInterview.contains(el) && prepInterview.classList && prepInterview.classList.contains('hidden')) {
      if (typeof window !== 'undefined') window.location.hash = '#/prep/interview';
      return true;
    }
    const prepChecklist = document.getElementById('prep-checklist');
    if (prepChecklist && typeof prepChecklist.contains === 'function' && prepChecklist.contains(el) && prepChecklist.classList && prepChecklist.classList.contains('hidden')) {
      if (typeof window !== 'undefined') window.location.hash = '#/prep/checklist';
      return true;
    }
    return false;
  }

  // [v7.1 NEW] 인-페이지 서브 섹션 정밀 스무스 스크롤 핸들러 (라우터 충돌 방지)
  function scrollToSubSection(targetId, behavior = 'smooth') {
    if (!targetId) return;
    const cleanId = targetId.replace('#', '').trim();
    const el = document.getElementById(cleanId);
    if (!el) return;

    // 상위 접이식(<details>) 영역이 닫혀있는 경우 자동 펼치기
    let curr = el.parentElement;
    while (curr) {
      if (curr.tagName === 'DETAILS' && !curr.open) {
        curr.open = true;
      }
      curr = curr.parentElement;
    }

    if (checkPrepSubTabAndSwitch(el)) {
      setTimeout(() => scrollToSubSection(cleanId, behavior), 80);
      return;
    }

    const hdrEl = document.querySelector('header');
    const headerH = hdrEl ? hdrEl.getBoundingClientRect().height : (window.innerWidth < 640 ? 56 : 64);
    const tocEl = document.getElementById('cn-toc');
    const tocH = (tocEl && !tocEl.hidden && getComputedStyle(tocEl).position === 'sticky') ? tocEl.getBoundingClientRect().height : 0;
    // breadcrumbNav는 페이지 상단에 위치한 비고정(non-sticky) 요소이므로 오프셋에서 제외
    const tabNav = document.getElementById('main-tab-nav');
    const tabH = (tabNav && !tabNav.classList.contains('hidden') && window.innerWidth < 1024) ? tabNav.getBoundingClientRect().height : 0;
    const totalOffset = headerH + tabH + tocH + 16;
    const targetTop = el.getBoundingClientRect().top + window.pageYOffset - totalOffset;
    window.scrollTo({ top: Math.max(0, targetTop), left: 0, behavior: behavior });

    // 검색/이동 타깃 강조 펄스 링 표시
    if (el.classList && typeof el.classList.add === 'function') {
      el.classList.add('ring-4', 'ring-brand-400', 'ring-offset-2', 'transition-all');
      setTimeout(() => {
        el.classList.remove('ring-4', 'ring-brand-400', 'ring-offset-2');
      }, 2500);
    }
  }
  window.scrollToSubSection = scrollToSubSection;

  // Helper to update global breadcrumb trail
  // [v13.1] 화면을 옮기면 브라우저 탭·방문 기록·즐겨찾기 제목도 그 화면 이름으로
  const CN_BASE_TITLE = document.title;
  function cnSetRouteTitle(label) {
    const clean = String(label || '').replace(/<[^>]*>/g, '').trim();
    document.title = clean ? clean + ' · Civil Navigator' : CN_BASE_TITLE;
    const h = document.getElementById('cn-route-h1');
    if (h) { h.textContent = clean; h.hidden = !clean; }
  }
  window.cnSetRouteTitle = cnSetRouteTitle;
  function updateBreadcrumbs(items) {
    cnSetRouteTitle(items && items.length > 1 ? items[items.length - 1].label : '');
    const trail = document.getElementById('breadcrumb-trail');
    if (!trail) return;
    trail.innerHTML = items.map((item, idx) => {
      const isLast = idx === items.length - 1;
      if (isLast) {
        return `<span class="text-ink-900 font-extrabold shrink-0" id="breadcrumb-current">${item.label}</span>`;
      }
      const icon = idx === 0 ? '<i class="fa-solid fa-house text-[11px] mr-1"></i>' : '';
      return `<a href="${item.href || '#/'}" class="hover:text-brand-600 transition flex items-center text-ink-500 shrink-0">${icon}<span>${item.label}</span></a><span class="text-ink-300 shrink-0">›</span>`;
    }).join('');
  }
  window.updateBreadcrumbs = updateBreadcrumbs;

  // Helper to sync active state across desktop header and sticky tab bar
  function syncNavActive(activePillar) {
    // Desktop header links
    document.querySelectorAll('.header-nav-link').forEach(link => {
      const p = link.getAttribute('data-pillar');
      if (p === activePillar) {
        link.className = 'header-nav-link active rounded-xl px-2.5 py-1.5 transition bg-ink-900 text-white shadow-soft whitespace-nowrap';
      } else {
        link.className = 'header-nav-link rounded-xl px-2.5 py-1.5 transition hover:bg-ink-50 hover:text-ink-900 text-ink-600 whitespace-nowrap';
      }
    });

    // Sticky tab buttons
    document.querySelectorAll('.main-tab-btn').forEach(btn => {
      const t = btn.getAttribute('data-tab');
      if (t === activePillar) {
        btn.className = 'main-tab-btn active shrink-0 whitespace-nowrap flex items-center gap-1.5 px-3.5 sm:px-4 py-2 sm:py-2.5 rounded-xl sm:rounded-2xl text-xs sm:text-sm font-extrabold transition-all duration-200 bg-ink-900 text-white shadow-soft scale-[1.02]';
      } else {
        btn.className = 'main-tab-btn shrink-0 whitespace-nowrap flex items-center gap-1.5 px-3.5 sm:px-4 py-2 sm:py-2.5 rounded-xl sm:rounded-2xl text-xs sm:text-sm font-extrabold transition-all duration-200 bg-white hover:bg-ink-50 text-ink-600 border border-ink-200/80';
      }
    });
  }
  window.syncNavActive = syncNavActive;

  // Render 8 Department Independent Detail Page
  function renderDeptDetailView(deptId) {
    const dept = DEPARTMENTS.find(d => d.id === deptId);
    if (!dept) {
      window.location.hash = '#/careers';
      return;
    }

    const catLabel = (CATEGORIES.find(c => c.id === dept.cat) || {}).label || '설계 직무';

    // Update Header Elements
    const iconEl = document.getElementById('dept-view-icon');
    const catEl = document.getElementById('dept-view-cat');
    const titleEl = document.getElementById('dept-view-title');
    const taglineEl = document.getElementById('dept-view-tagline');

    if (iconEl) iconEl.innerText = dept.icon;
    if (catEl) catEl.innerText = catLabel;
    if (titleEl) titleEl.innerText = `${dept.name} 엔지니어링 직무 가이드`;
    if (taglineEl) taglineEl.innerText = `"${dept.tagline}"`;

    // Render Body Elements
    const bodyEl = document.getElementById('dept-view-body');
    if (bodyEl) {
      bodyEl.innerHTML = `
        <!-- 섹션 1: 하는 일 및 역할 개요 -->
        <div class="p-6 rounded-3xl bg-white border border-ink-200/90 shadow-xs space-y-4" id="dept-sec-summary">
          <div class="flex items-center gap-2 border-b border-ink-100 pb-3">
            <span class="flex h-7 w-7 rounded-xl bg-brand-50 text-brand-600 text-sm font-black items-center justify-center border border-brand-100">📌</span>
            <h3 class="text-lg font-black text-ink-900">1. 부서 역할 및 수행 업무 개요</h3>
          </div>
          <p class="text-sm sm:text-base leading-relaxed text-ink-800 font-medium">
            ${esc(dept.summary)}
          </p>
          <div class="p-4 rounded-2xl bg-amber-50/70 border border-amber-200/80 text-xs sm:text-sm text-amber-950 flex items-start gap-2.5">
            <i class="fa-solid fa-circle-info text-amber-600 mt-0.5 shrink-0"></i>
            <div class="leading-relaxed"><strong class="text-ink-800">[작성자 실무 참고 의견]</strong> ${esc(dept.note)}</div>
          </div>
        </div>

        <!-- 섹션 2: 4대 핵심 직무 상세 -->
        <div class="p-6 rounded-3xl bg-white border border-ink-200/90 shadow-xs space-y-4" id="dept-sec-jobs">
          <div class="flex items-center gap-2 border-b border-ink-100 pb-3">
            <span class="flex h-7 w-7 rounded-xl bg-brand-50 text-brand-600 text-sm font-black items-center justify-center border border-brand-100">📐</span>
            <h3 class="text-lg font-black text-ink-900">2. 4대 핵심 실무 업무</h3>
          </div>
          <div class="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            ${dept.jobs.map((job, idx) => `
              <div class="p-4 rounded-2xl bg-ink-50/70 border border-ink-100 flex items-start gap-3">
                <span class="flex h-6 w-6 rounded-full bg-brand-500 text-white font-extrabold text-xs items-center justify-center shrink-0 mt-0.5">${idx + 1}</span>
                <span class="text-xs sm:text-sm font-bold text-ink-900 leading-snug">${esc(job)}</span>
              </div>
            `).join('')}
          </div>
        </div>

        <!-- 섹션 3: 실무 소프트웨어 & 직무 지표 -->
        <div class="p-6 rounded-3xl bg-white border border-ink-200/90 shadow-xs space-y-5" id="dept-sec-tools">
          <div class="flex items-center gap-2 border-b border-ink-100 pb-3">
            <span class="flex h-7 w-7 rounded-xl bg-brand-50 text-brand-600 text-sm font-black items-center justify-center border border-brand-100">💻</span>
            <h3 class="text-lg font-black text-ink-900">3. 실무 도구 &amp; 3대 직무 지표</h3>
          </div>
          <div>
            <span class="text-xs font-bold text-ink-500 block mb-2">실무에서 주로 사용하는 소프트웨어 / 도구:</span>
            <div class="flex flex-wrap gap-2">
              ${dept.programs.map(p => `
                <span class="rounded-xl border border-brand-200 bg-brand-50/80 px-3 py-1.5 text-xs font-bold text-brand-900 shadow-2xs">${esc(p)}</span>
              `).join('')}
            </div>
          </div>
          <div>
            <span class="text-xs font-bold text-ink-500 block mb-2">3대 직무 지표 점검 (야근 빈도 · 기술사 필요도 · 현장 출장):</span>
            <div class="grid grid-cols-1 sm:grid-cols-3 gap-3 p-4 rounded-2xl bg-ink-50/60 border border-ink-100">
              ${RATING_META.map(m => gaugeHTML(dept.ratings[m.key], m.label, m.icon, m.key)).join('')}
            </div>
          </div>
        </div>

        <!-- 섹션 4: 관련 과목 & 적성 -->
        <div class="p-6 rounded-3xl bg-white border border-ink-200/90 shadow-xs space-y-4" id="dept-sec-courses">
          <div class="flex items-center gap-2 border-b border-ink-100 pb-3">
            <span class="flex h-7 w-7 rounded-xl bg-brand-50 text-brand-600 text-sm font-black items-center justify-center border border-brand-100">📚</span>
            <h3 class="text-lg font-black text-ink-900">4. 학부 추천 선수 과목 &amp; 적성 매칭</h3>
          </div>
          <div>
            <span class="text-xs font-bold text-ink-500 block mb-2">학부에서 특히 열심히 들어두면 좋은 전공 과목:</span>
            <div class="flex flex-wrap gap-2">
              ${dept.courses.map(c => `
                <span class="rounded-full bg-indigo-50 border border-indigo-200/80 px-3.5 py-1 text-xs font-bold text-indigo-900">${esc(c)}</span>
              `).join('')}
            </div>
          </div>
          <div class="pt-2 border-t border-ink-100">
            <span class="text-xs font-bold text-ink-500 block mb-2">이런 성향과 강점을 가진 분께 잘 맞습니다:</span>
            <div class="grid grid-cols-1 sm:grid-cols-2 gap-2">
              ${dept.keywords.map(k => `
                <div class="p-2.5 rounded-xl bg-ink-50/70 border border-ink-100 flex items-center gap-2 text-xs sm:text-[13px] text-ink-800">
                  <span class="text-brand-500 font-bold">✓</span>
                  <span>${esc(k)}</span>
                </div>
              `).join('')}
            </div>
          </div>
        </div>

        <!-- 섹션 5: 선배 실무 조언 -->
        <div class="p-6 rounded-3xl bg-white border border-ink-200/90 shadow-xs space-y-4" id="dept-sec-tips">
          <div class="flex items-center gap-2 border-b border-ink-100 pb-3">
            <span class="flex h-7 w-7 rounded-xl bg-brand-50 text-brand-600 text-sm font-black items-center justify-center border border-brand-100">💡</span>
            <h3 class="text-lg font-black text-ink-900">5. 선배 실무 조언 &amp; 노하우</h3>
          </div>
          <div class="space-y-3">
            ${dept.tips.map((tip, idx) => `
              <div class="p-4 rounded-2xl bg-ink-50/80 border border-ink-200/80 text-xs sm:text-sm text-ink-800 leading-relaxed flex items-start gap-3">
                <span class="flex h-5 w-5 rounded-full bg-brand-600 text-white font-extrabold text-[11px] items-center justify-center shrink-0 mt-0.5">${idx + 1}</span>
                <div class="flex-1">${tip}</div>
              </div>
            `).join('')}
          </div>
        </div>

        <!-- 섹션 6: 추천 실습 -->
        <div class="p-6 rounded-3xl bg-white border border-ink-200/90 shadow-xs space-y-4" id="dept-sec-practice">
          <div class="flex items-center gap-2 border-b border-ink-100 pb-3">
            <span class="flex h-7 w-7 rounded-xl bg-brand-50 text-brand-600 text-sm font-black items-center justify-center border border-brand-100">🎯</span>
            <h3 class="text-lg font-black text-ink-900">6. 학부생 추천 실습 과제</h3>
          </div>
          <div class="p-4 rounded-2xl bg-brand-50/50 border border-brand-100 text-xs sm:text-sm text-brand-950 flex items-start gap-3">
            <span class="text-brand-600 font-extrabold mt-0.5">과제:</span>
            <span class="font-bold">${esc(dept.task)}</span>
          </div>
          ${dept.id === 'bridge_struct' ? `
            <div class="p-5 rounded-2xl bg-gradient-to-r from-brand-50 via-white to-indigo-50 border-2 border-brand-300 flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-xs">
              <div>
                <div class="flex items-center gap-2 mb-1">
                  <span class="px-2 py-0.5 rounded-full bg-brand-600 text-white text-[11px] font-black">실전 전공 실습 연계</span>
                  <span class="text-xs font-bold text-brand-900">비균열 선형탄성 해석</span>
                </div>
                <h4 class="text-sm sm:text-base font-extrabold text-ink-900">단순보 손계산·단위 점검 (기초 역학 복습 &amp; MIDAS 전산해석 연계)</h4>
                <p class="text-xs text-ink-600 mt-0.5">평형방정식(반력·모멘트)과 단면 2차 모멘트, 처짐 손계산으로 단위를 점검하고 MIDAS 해석 결과를 상호 검증합니다.</p>
              </div>
              <a href="#/learn/beam" class="shrink-0 px-4 py-3 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs sm:text-sm font-bold transition shadow-soft flex items-center justify-center gap-2">
                <span>📐 단순보 손계산·단위 점검 바로가기</span>
                <i class="fa-solid fa-arrow-right text-xs"></i>
              </a>
            </div>
          ` : ''}
        </div>
      `;
    }

    // Render Footer Elements
    const footerEl = document.getElementById('dept-view-footer');
    if (footerEl) {
      footerEl.innerHTML = `
        <div class="p-5 rounded-2xl bg-brand-50/70 border border-brand-200">
          <strong class="text-xs sm:text-sm font-extrabold text-brand-950 block mb-1">🎯 [핵심 요약 및 다음 단계] ${esc(dept.name)} 직무 가이드</strong>
          <p class="text-[13.5px] sm:text-sm leading-relaxed text-brand-900">
            ${esc(dept.name)}는 ${esc(dept.summary.split('.')[0])}. 
            학점 이수에 그치지 말고 관련 설계 과목의 과제물을 정리하여 나만의 직무 포트폴리오로 발전시켜 보세요.
          </p>
        </div>
        <div class="flex flex-col sm:flex-row items-center justify-between gap-3 pt-2">
          <a href="#/careers#explorer" onclick="returnToExplorer(); return false;" class="w-full sm:w-auto px-5 py-3 rounded-xl border border-ink-200 bg-white hover:bg-ink-50 text-ink-800 text-xs sm:text-sm font-bold shadow-soft transition flex items-center justify-center gap-2 cursor-pointer">
            <i class="fa-solid fa-arrow-left text-xs"></i>
            <span>8대 직무 목록으로 돌아가기</span>
          </a>
          ${dept.id === 'bridge_struct' ? `
            <a href="#/learn/beam" class="w-full sm:w-auto px-5 py-3 rounded-xl bg-brand-600 hover:bg-brand-700 text-white text-xs sm:text-sm font-bold shadow-soft transition flex items-center justify-center gap-2 cursor-pointer">
              <span>📐 단순보 탄성해석 실습 바로가기</span>
              <i class="fa-solid fa-arrow-right text-xs"></i>
            </a>
          ` : `
            <a href="#/prep" class="w-full sm:w-auto px-5 py-3 rounded-xl bg-ink-900 hover:bg-brand-600 text-white text-xs sm:text-sm font-bold shadow-soft transition flex items-center justify-center gap-2 cursor-pointer">
              <span>취업 준비 점검표로 이동</span>
              <i class="fa-solid fa-arrow-right text-xs"></i>
            </a>
          `}
        </div>
      `;
    }

    // Breadcrumb Update
    updateBreadcrumbs([
      { label: '홈', href: '#/' },
      { label: '진로 비교', href: '#/careers' },
      { label: '8대 설계 직무', href: '#/careers/explorer' },
      { label: `${dept.name}` }
    ]);

    // Nav active sync
    syncNavActive('careers');
  }
  window.renderDeptDetailView = renderDeptDetailView;
  /* ------------------------------------------------------------------
   * SUB-PILL CHAPTER NAVIGATION SYSTEM (v7.4)
   * ------------------------------------------------------------------ */
  const SUBPILL_CONFIG = window.SUBPILL_CONFIG = {
    learn: [
      { id: 'practical', hash: '#/learn/practical', label: '📝 실기 말따먹기(서술형)', title: '토목기사 실기 말따먹기(서술형)' },
      { id: 'calc', hash: '#/learn/calc', label: '🧮 실기 계산문제', title: '토목기사 실기 계산문제' },
      { id: 'exam', hash: '#/learn/exam', label: '📘 기사 시험 안내', title: '토목기사 시험 안내' },
      { id: 'basics', hash: '#/learn/basics', label: '🌱 도면·용어 기초', title: '도면·용어·4년 전공 지도' },
      { id: 'course', hash: '#/learn/course', label: '📖 전공 교과 & 포트폴리오', title: '전공 교과 & 포트폴리오' }
    ],
    careers: [
      { id: 'paths', hash: '#/careers/paths', label: '🏛️ 4대 주요 진로 비교', title: '4대 주요 진로 비교' },
      { id: 'explorer', hash: '#/careers/explorer', label: '🏗️ 8대 설계 직무', title: '8대 설계 직무' },
      { id: 'grad', hash: '#/careers/grad', label: '🎓 대학원 진학 가이드', title: '대학원 진학 가이드' },
      { id: 'lifecycle', hash: '#/careers/lifecycle', label: '📈 연봉·커리어 길게 보기', title: '연봉·커리어 길게 보기' },
      { id: 'lifelong', hash: '#/careers/lifelong', label: '🧭 입사 후 커리어 관리', title: '입사 후 커리어 관리' },
      { id: 'pivoting', hash: '#/careers/pivoting', label: '💡 토목 + 다른 길', title: '토목 + 다른 길' }
    ],
    prep: [
      { id: 'checklist', hash: '#/prep/checklist', label: '📋 채용요건 진단', title: '채용요건 진단' },
      { id: 'intel', hash: '#/prep/intel', label: '🏢 채용 기준 비교', title: '채용 기준 비교' },
      { id: 'docs', hash: '#/prep/docs', label: '✍️ 자소서·NCS·채용 달력', title: '자소서·NCS·채용 달력' },
      { id: 'interview', hash: '#/prep/interview', label: '💬 기술면접 연습 질문', title: '기술면접 연습 질문' }
    ],
    planner: [
      { id: 'planner', hash: '#/planner', label: '📅 내 준비 계획', title: '내 준비 계획' },
      { id: 'guide', hash: '#/grade', label: '🎓 학년별 로드맵', title: '학년별 로드맵' },
      { id: 'senior', hash: '#/grade/senior', label: '🚀 4학년 취업 로드맵', title: '4학년 취업 로드맵' },
      { id: 'firstjob', hash: '#/planner/firstjob', label: '🏢 입사 첫 달 & 선배 후기', title: '입사 첫 달 & 선배 후기' }
    ],
    grade: [
      { id: 'planner', hash: '#/planner', label: '📅 내 준비 계획', title: '내 준비 계획' },
      { id: 'guide', hash: '#/grade', label: '🎓 학년별 로드맵', title: '학년별 로드맵' },
      { id: 'senior', hash: '#/grade/senior', label: '🚀 4학년 취업 로드맵', title: '4학년 취업 로드맵' },
      { id: 'firstjob', hash: '#/planner/firstjob', label: '🏢 입사 첫 달 & 선배 후기', title: '입사 첫 달 & 선배 후기' }
    ]
  };

  const SUBROUTE_SECTION_MAP = {
    // careers
    paths: 'paths',
    planner: 'action-planner',
    explorer: 'explorer',
    lifecycle: 'career-lifecycle',
    lifelong: 'lifelong-career-guide',
    pivoting: 'pivoting-guide',
    grad: 'grad-school-guide',
    // prep
    checklist: 'spec-checklist',
    intel: 'career-intel',
    interview: 'interview-cheatsheet',
    // learn
    course: 'course-portfolio-guide',
    practical: 'practical-exam-section',
    calc: 'calc-practice-section',
    exam: 'exam-guide-section',
    basics: 'starter-basics-section',
    docs: 'jobprep-docs-section',
    firstjob: 'first-job-section',
    // grade & planner
    guide: 'grade-guide-section',
    senior: 'senior-roadmap'
  };

  const DEFAULT_SUBROUTES = window.DEFAULT_SUBROUTES = {
    learn: 'practical',
    careers: 'paths',
    prep: 'checklist',
    planner: 'planner',
    grade: 'guide'
  };

  function renderSubPillNav(pillar, activeSubId) {
    const nav = document.getElementById('sub-pill-nav');
    const container = document.getElementById('sub-pill-container');
    if (!nav || !container) return;

    const items = SUBPILL_CONFIG[pillar];
    if (!items || items.length === 0) {
      nav.classList.add('hidden');
      return;
    }

    nav.classList.remove('hidden');
    container.innerHTML = items.map(item => {
      const isActive = (item.id === activeSubId);
      const activeClasses = isActive 
        ? 'bg-brand-600 text-white shadow-xs font-bold border-brand-600' 
        : 'bg-white text-ink-700 hover:bg-ink-100/80 border-ink-200 font-semibold';
      return `<a href="${item.hash}" data-sub="${item.id}" class="sub-pill-btn shrink-0 whitespace-nowrap px-3 py-1.5 rounded-xl text-[13px] border transition-all ${activeClasses}">${item.label}</a>`;
    }).join('');

    setTimeout(() => {
      const activeBtn = container.querySelector('[data-sub="' + activeSubId + '"]');
      if (activeBtn) {
        let sc = activeBtn.parentElement;
        while (sc && sc !== document.body && !(sc.scrollWidth > sc.clientWidth + 2)) sc = sc.parentElement;
        if (sc && sc !== document.body) {
          const r = activeBtn.getBoundingClientRect(), cr = sc.getBoundingClientRect();
          sc.scrollTo({ left: sc.scrollLeft + (r.left - cr.left) - (cr.width - r.width) / 2, behavior: 'smooth' });
        }
      }
    }, 50);
  }
  window.renderSubPillNav = renderSubPillNav;

  // State preservation for department explorer return
  window._isReturningToExplorer = false;
  window.saveExplorerState = function(deptId) {
    window._lastDeptId = deptId;
    window._lastDeptCardId = 'dept-card-' + deptId;
    window._lastExplorerScrollY = window.pageYOffset;
  };

  window.returnToExplorer = function() {
    window._isReturningToExplorer = true;
    window.location.hash = '#/careers/explorer';
  };

  // Main Hash Route Handler (v7.4 Subrouting & Viewport Density Stabilization)
  function handleHashRoute(overrideHash) {
    let hash = (typeof overrideHash === 'string' && overrideHash) ? overrideHash : (window.location.hash || '');

    // [v7.3 ROUTER DEFENSE 1]: In-page department section sub-anchors (Smooth scroll)
    if (hash.startsWith('#dept-sec-')) {
      const subId = hash.replace('#', '').trim();
      scrollToSubSection(subId, 'smooth');
      return;
    }

    // [v7.3 ROUTER DEFENSE 2]: In-page beam practice sub-anchors (Smooth scroll)
    if (hash.startsWith('#beam-')) {
      const subId = hash.replace('#', '').trim();
      scrollToSubSection(subId, 'smooth');
      return;
    }

    // [v8.6 ROUTER DEFENSE 3]: In-page CPM practice sub-anchors -> Redirect to Practical Exam
    if (hash.startsWith('#cpm-sec-') || hash.startsWith('#/learn/cpm')) {
      window.location.hash = '#/learn/practical';
      return;
    }

    // [v8.6 ROUTER PRESERVATION]: Record visited view before any route branching or early return
    if (hash && hash !== '#/' && hash !== '#' && hash !== '' && hash !== '#/home' && !hash.startsWith('#dept-sec-') && !hash.startsWith('#beam-') && !hash.startsWith('#cpm-sec-')) {
      safeStorage.setItem('civil_nav_last_view', hash);
      let vTitle = '진로 가이드맵';
      if (hash.startsWith('#/learn/beam')) vTitle = '단순보 탄성해석 실습';
      else if (hash.startsWith('#/learn/practical')) vTitle = '토목기사 실기 연습';
      else if (hash.startsWith('#/careers/')) {
        const pId = hash.replace('#/careers/', '').split('?')[0].split('#')[0].trim();
        const dObj = typeof DEPARTMENTS !== 'undefined' ? DEPARTMENTS.find(d => d.id === pId) : null;
        vTitle = dObj ? (dObj.name || dObj.title) + ' 직무 상세' : '직무 상세';
      } else if (hash.startsWith('#/planner')) vTitle = '내 준비 계획';
      else if (hash.startsWith('#/compare')) vTitle = '진로 탐색 & 4대 비교';
      else if (hash.startsWith('#/prep')) vTitle = '취업 준비 로드맵';
      else if (hash.startsWith('#/careers')) vTitle = '진로 탐색 & 4대 비교';
      else if (hash.startsWith('#/learn')) vTitle = '전공 학습 및 기사';
      else if (hash.startsWith('#/grade')) vTitle = '학년별 로드맵';
      else if (hash.startsWith('#/community')) vTitle = '선배 커뮤니티';
      else if (hash.startsWith('#/all')) vTitle = '전체 모아보기';
      else vTitle = '이전 열람 페이지';

      safeStorage.setItem('civil_nav_last_view_title', vTitle);
      if (typeof updateHeroResumeStatus === 'function') updateHeroResumeStatus();
    }

    const homePortal = document.getElementById('home-hero-container');
    const deptView = document.getElementById('dept-detail-view');
    const beamView = document.getElementById('beam-detail-view');
    const tabNav = document.getElementById('main-tab-nav');
    const subPillNav = document.getElementById('sub-pill-nav');
    const breadcrumbNav = document.getElementById('global-breadcrumb-nav');

    // [v8.7 ARCHITECTURE] Centralized reset: unconditionally hide all standalone views and sections first
    function resetAllViews() {
      if (homePortal) homePortal.classList.add('hidden');
      if (deptView) deptView.classList.add('hidden');
      if (beamView) beamView.classList.add('hidden');
      ALL_SECTION_IDS.forEach(id => {
        const el = document.getElementById(id);
        if (el) el.classList.add('hidden');
      });
    }

    // Case 0-B: Alias routing for legacy planner URL & grad URL
    if (hash === '#/careers/planner') {
      window.location.hash = '#/planner';
      return;
    }
    if (hash === '#/learn/grad' || hash.startsWith('#/learn/grad')) {
      window.location.hash = '#/careers/grad';
      return;
    }
    if (hash.startsWith('#/careers/road_airport')) {
      window.location.hash = '#/careers/road_main';
      return;
    }
    if (hash.startsWith('#/careers/geotech_tunnel')) {
      window.location.hash = '#/careers/geotech_soil';
      return;
    }
    if (hash.startsWith('#/careers/water_resources')) {
      window.location.hash = '#/careers/water_river';
      return;
    }
    if (hash.startsWith('#/careers/railway')) {
      window.location.hash = '#/careers/rail_airport';
      return;
    }

    // [v13.2] 없는 주소(#/foo 등)는 엉뚱한 화면 대신 홈으로 보내고 알려 줌
    if (hash && hash.indexOf('#/') === 0) {
      const seg = hash.slice(2).split(/[\/?#]/)[0];
      if (seg && ['all', 'careers', 'community', 'compare', 'grade', 'home', 'learn', 'planner', 'prep'].indexOf(seg) < 0) {
        if (typeof window.showQuickToast === 'function') window.showQuickToast('찾는 화면이 없어 홈으로 이동했어요.');
        window.location.replace('#/');
        return;
      }
    }

    // Case 0: Home Portal Route ('#/' or empty or '#/home') - Instant jump
    if (!hash || hash === '#' || hash === '#/' || hash === '#/home') {
      window._isReturningToExplorer = false;
      window._lastExplorerScrollY = null;
      window._lastDeptCardId = null;

      resetAllViews();
      if (homePortal) homePortal.classList.remove('hidden');
      if (tabNav) tabNav.classList.remove('hidden');
      if (subPillNav) subPillNav.classList.add('hidden');

      // Breadcrumb hidden on Home Portal for clean UX
      if (breadcrumbNav) {
        breadcrumbNav.classList.add('hidden');
        breadcrumbNav.classList.remove('sticky', 'top-14', 'sm:top-16', 'z-30', 'shadow-xs');
      }

      updateBreadcrumbs([
        { label: '홈' }
      ]);
      syncNavActive('home');
      window.scrollTo({ top: 0, left: 0, behavior: 'auto' });
      return;
    }

    // For all specific views and pillars, hide all views first and reveal breadcrumb
    resetAllViews();
    if (breadcrumbNav) breadcrumbNav.classList.remove('hidden');

    // Case 1: Department Independent Detail View (#/careers/:deptId)
    if (hash.startsWith('#/careers/')) {
      const pathPart = hash.replace('#/careers/', '');
      const rawDeptId = pathPart.split('?')[0].split('#')[0].trim();
      const isDept = typeof DEPARTMENTS !== 'undefined' && DEPARTMENTS.some(d => d.id === rawDeptId);

      if (isDept) {
        // Save scroll position for return if not already saved
        if (!window._lastDeptCardId) {
          window._lastDeptCardId = 'dept-card-' + rawDeptId;
          window._lastExplorerScrollY = window.pageYOffset;
        }

        if (deptView) deptView.classList.remove('hidden');
        if (tabNav) tabNav.classList.add('hidden');
        if (subPillNav) subPillNav.classList.add('hidden');

        // Sticky breadcrumb in detail view
        if (breadcrumbNav) {
          breadcrumbNav.classList.add('sticky', 'top-14', 'sm:top-16', 'z-30', 'shadow-xs');
        }

        renderDeptDetailView(rawDeptId);

        const subAnchor = pathPart.includes('#') ? pathPart.split('#')[1].trim() : null;
        if (subAnchor) {
          requestAnimationFrame(() => scrollToSubSection(subAnchor, 'smooth'));
        } else {
          window.scrollTo({ top: 0, left: 0, behavior: 'auto' });
        }
        return;
      }
    }

    // Case 2: Simple Beam Calculation Practice View (#/learn/beam)
    if (hash.startsWith('#/learn/beam')) {
      if (beamView) beamView.classList.remove('hidden');
      if (tabNav) tabNav.classList.add('hidden');
      if (subPillNav) subPillNav.classList.add('hidden');

      // Sticky breadcrumb in practice view
      if (breadcrumbNav) {
        breadcrumbNav.classList.add('sticky', 'top-14', 'sm:top-16', 'z-30', 'shadow-xs');
      }

      updateBreadcrumbs([
        { label: '홈', href: '#/' },
        { label: '전공 학습', href: '#/learn/course' },
        { label: '단순보 탄성해석 실습' }
      ]);
      syncNavActive('learn');
      if (typeof initBeamSolverAutoSave === 'function') initBeamSolverAutoSave();
      if (typeof restoreBeamDraft === 'function') restoreBeamDraft();

      const subAnchor = hash.includes('#') && hash.split('#').length > 2 ? hash.split('#')[2].trim() : null;
      if (subAnchor) {
        requestAnimationFrame(() => scrollToSubSection(subAnchor, 'smooth'));
      } else {
        window.scrollTo({ top: 0, left: 0, behavior: 'auto' });
      }
      return;
    }

    // Case 2-2: Removed CPM View -> Redirect to Practical Exam
    if (hash.startsWith('#/learn/cpm')) {
      window.location.hash = '#/learn/practical';
      return;
    }

    // Case 3: Standard Pillars & Modular Sub-routes
    if (deptView) deptView.classList.add('hidden');
    if (beamView) beamView.classList.add('hidden');
    if (tabNav) tabNav.classList.remove('hidden');

    // Breadcrumb in regular document flow on general screens
    if (breadcrumbNav) {
      breadcrumbNav.classList.remove('sticky', 'top-14', 'sm:top-16', 'z-30', 'shadow-xs');
    }
    // [v8.6] last_view recording handled at top of handleHashRoute

    let cleanHash = hash.replace(/^#[/]?/, '');
    let targetSubId = null;

    if (cleanHash.includes('#')) {
      const parts = cleanHash.split('#');
      cleanHash = parts[0];
      targetSubId = parts[1];
    }
    let queryString = '';
    if (cleanHash.includes('?')) {
      const qParts = cleanHash.split('?');
      cleanHash = qParts[0];
      queryString = qParts[1];
    }

    let pillar = 'careers';
    let subRoute = null;

    if (cleanHash.startsWith('planner/')) {
      pillar = 'planner';
      subRoute = cleanHash.replace('planner/', '').trim() || 'planner';
    } else if (cleanHash === 'planner') {
      pillar = 'planner';
      subRoute = 'planner';
    } else if (cleanHash.startsWith('careers/planner') || cleanHash === 'careers/planner') {
      pillar = 'planner';
      subRoute = 'planner';
    } else if (cleanHash.startsWith('careers/')) {
      pillar = 'careers';
      subRoute = cleanHash.replace('careers/', '').trim();
    } else if (cleanHash.startsWith('prep/')) {
      pillar = 'prep';
      subRoute = cleanHash.replace('prep/', '').trim();
    } else if (cleanHash.startsWith('learn/')) {
      pillar = 'learn';
      subRoute = cleanHash.replace('learn/', '').trim();
    } else if (cleanHash === 'grade/senior' || cleanHash === 'senior') {
      pillar = 'planner';
      subRoute = 'senior';
    } else if (cleanHash.startsWith('grade/')) {
      pillar = 'planner';
      subRoute = cleanHash.replace('grade/', '').trim() || 'guide';
    } else if (cleanHash === 'prep') {
      pillar = 'prep';
    } else if (cleanHash === 'learn' || cleanHash === 'archive') {
      pillar = 'learn';
    } else if (cleanHash === 'grade') {
      pillar = 'planner';
      subRoute = 'guide';
    } else if (cleanHash === 'all') {
      pillar = 'all';
    } else {
      pillar = 'careers';
    }

    // Backward compatibility for anchor hashes
    if (targetSubId) {
      if (targetSubId === 'explorer') { pillar = 'careers'; subRoute = 'explorer'; }
      else if (targetSubId === 'career-lifecycle') { pillar = 'careers'; subRoute = 'lifecycle'; }
      else if (targetSubId === 'lifelong-career-guide') { pillar = 'careers'; subRoute = 'lifelong'; }
      else if (targetSubId === 'pivoting-guide' || targetSubId === 'hitech-infra-track') { pillar = 'careers'; subRoute = 'pivoting'; }
      else if (targetSubId === 'spec-checklist' || targetSubId === 'civil-pe-planner') { pillar = 'prep'; subRoute = 'checklist'; }
      else if (targetSubId === 'career-intel' || targetSubId === 'official-bookmarks-map') { pillar = 'prep'; subRoute = 'intel'; }
      else if (targetSubId === 'interview-cheatsheet' || targetSubId === 'situational-interview-guide' || targetSubId === 'future-tech-interview') { pillar = 'prep'; subRoute = 'interview'; }
      else if (targetSubId === 'practical-exam-section' || targetSubId === 'practical-lab') { pillar = 'learn'; subRoute = 'practical'; }
      else if (targetSubId === 'course-portfolio-guide' || targetSubId === 'software-mini-templates') { pillar = 'learn'; subRoute = 'course'; }
      else if (targetSubId === 'grad-school-guide') { pillar = 'careers'; subRoute = 'grad'; }
      else if (targetSubId === 'grade-guide-section' || targetSubId === 'military-bridge-guide') { pillar = 'planner'; subRoute = 'guide'; }
      else if (targetSubId === 'senior-roadmap') { pillar = 'planner'; subRoute = 'senior'; }
      else if (targetSubId === 'action-planner') { pillar = 'planner'; subRoute = 'planner'; }
    }

    if (pillar !== 'all' && !subRoute) {
      subRoute = DEFAULT_SUBROUTES[pillar] || 'paths';
    }
    // [v13.6] 없는 하위 주소(#/learn/xyz 등)는 그 메뉴의 첫 화면 주소로 바로잡음 (이동 경로·하위 탭 표시가 비지 않게)
    if (pillar !== 'all' && subRoute && !SUBROUTE_SECTION_MAP[subRoute]) {
      subRoute = DEFAULT_SUBROUTES[pillar] || 'paths';
      const fixItem = (SUBPILL_CONFIG[pillar] || []).find(p => p.id === subRoute);
      if (fixItem && window.history && typeof window.history.replaceState === 'function') window.history.replaceState(null, '', fixItem.hash);
    }

    if (pillar === 'learn' && subRoute === 'practical') {
      if (typeof window.initPracticalExamView === 'function') {
        window.initPracticalExamView();
      }
      if ((queryString.includes('type=cpm') || hash.includes('type=cpm')) && typeof window.filterPracticalType === 'function') {
        window.filterPracticalType('cpm');
      } else if ((queryString.includes('type=calc') || hash.includes('type=calc')) && typeof window.filterPracticalType === 'function') {
        window.filterPracticalType('calc');
      } else if ((queryString.includes('type=desc') || hash.includes('type=desc')) && typeof window.filterPracticalType === 'function') {
        window.filterPracticalType('desc');
      } else if ((queryString.includes('mode=wrongs') || hash.includes('mode=wrongs')) && typeof window.startPracticalMode === 'function') {
        window.startPracticalMode('wrongs');
      } else if ((queryString.includes('mode=review') || hash.includes('mode=review')) && typeof window.startPracticalMode === 'function') {
        window.startPracticalMode('review');
      } else if ((queryString.includes('mode=today10') || hash.includes('mode=today10')) && typeof window.startPracticalMode === 'function') {
        window.startPracticalMode('today10');
      }
      if (window.history && typeof window.history.replaceState === 'function' && (window.location.hash || '').includes('?')) {
        window.history.replaceState(null, '', '#/learn/practical');
        safeStorage.setItem('civil_nav_last_view', '#/learn/practical');
      }
    }

    // Section display control: Show ONLY active sub-section (or all if pillar === 'all')
    if (pillar === 'all') {
      ALL_SECTION_IDS.forEach(id => {
        const el = document.getElementById(id);
        if (el) {
          el.classList.remove('hidden');
          el.querySelectorAll('.reveal').forEach(r => r.classList.add('is-in'));
        }
      });
      if (subPillNav) subPillNav.classList.add('hidden');
      updateBreadcrumbs([
        { label: '홈', href: '#/' },
        { label: '전체 모아보기' }
      ]);
    } else {
      const activeSectionId = SUBROUTE_SECTION_MAP[subRoute] || SUBROUTE_SECTION_MAP[DEFAULT_SUBROUTES[pillar]];
      ALL_SECTION_IDS.forEach(id => {
        const el = document.getElementById(id);
        if (!el) return;
        if (id === activeSectionId) {
          el.classList.remove('hidden');
          el.querySelectorAll('.reveal').forEach(r => r.classList.add('is-in'));
        } else {
          el.classList.add('hidden');
        }
      });

      renderSubPillNav(pillar, subRoute);

      // Breadcrumbs (3-depth)
      const pillarNames = {
        learn: '기사 공부',
        careers: '진로 비교',
        prep: '취업 준비',
        planner: '내 계획',
        grade: '내 계획'
      };
      const subItem = (SUBPILL_CONFIG[pillar] || []).find(p => p.id === subRoute);
      const subTitle = subItem ? subItem.title : '';

      updateBreadcrumbs([
        { label: '홈', href: '#/' },
        { label: pillarNames[pillar] || '진로 비교', href: `#/${pillar}` },
        ...(subTitle ? [{ label: subTitle }] : [])
      ]);
    }

    // Nav active sync
    syncNavActive(pillar);
    if (typeof renderAllMath === 'function') { requestAnimationFrame(renderAllMath); }

    // [v7.4 RETURN MEMORY RESTORATION] & [v7.5 UNIFIED SCROLL RESTORATION]: Restores scroll on both return button AND browser back button / swipe gesture
    const isReturningFromDetail = window._isReturningToExplorer || 
      (typeof window._lastVisitedRoute === 'string' && window._lastVisitedRoute.startsWith('#/careers/') && (subRoute === 'explorer' || targetSubId === 'explorer'));

    if (isReturningFromDetail && window._lastExplorerScrollY !== null) {
      window._isReturningToExplorer = true;
    }

    if (pillar === 'careers' && subRoute === 'explorer' && window._isReturningToExplorer) {
      const savedY = window._lastExplorerScrollY;
      const targetCardId = window._lastDeptCardId;
      window._isReturningToExplorer = false;
      window._lastExplorerScrollY = null;
      window._lastDeptCardId = null;

      requestAnimationFrame(() => {
        if (savedY !== null && savedY !== undefined && savedY > 0) {
          window.scrollTo({ top: savedY, left: 0, behavior: 'auto' });
        } else if (targetCardId && document.getElementById(targetCardId)) {
          scrollToSubSection(targetCardId, 'auto');
        } else {
          window.scrollTo({ top: 0, left: 0, behavior: 'auto' });
        }
      });
      return;
    }

    // If navigating to an entirely different screen (Home, Prep, Learn, Grade), invalidate return memory
    if (pillar !== 'careers') {
      window._isReturningToExplorer = false;
      window._lastExplorerScrollY = null;
      window._lastDeptCardId = null;
    }

    // Cross-page target jump or new page top: Instant display
    if (targetSubId) {
      requestAnimationFrame(() => {
        scrollToSubSection(targetSubId, 'auto');
      });
    } else {
      window.scrollTo({ top: 0, left: 0, behavior: 'auto' });
    }
  }
  window.handleHashRoute = handleHashRoute;

  // =========================================================================
  // [v8.3 SCROLL SPY] In-page active subsection detection and breadcrumb sync
  // =========================================================================
  (function initScrollSpy() {
    let ticking = false;
    window.addEventListener('scroll', function() {
      if (!ticking) {
        window.requestAnimationFrame(function() {
          updateScrollSpy();
          ticking = false;
        });
        ticking = true;
      }
    }, { passive: true });

    function updateScrollSpy() {
      const hash = window.location.hash || '';
      if (!hash || hash === '#' || hash === '#/' || hash.startsWith('#/careers/bridge_') || hash.startsWith('#/learn/beam')) {
        return;
      }

      let currentPillar = null;
      if (hash.startsWith('#/careers')) currentPillar = 'careers';
      else if (hash.startsWith('#/prep')) currentPillar = 'prep';
      else if (hash.startsWith('#/learn')) currentPillar = 'learn';
      else if (hash.startsWith('#/grade')) currentPillar = 'grade';

      if (!currentPillar || typeof SUBPILL_CONFIG === 'undefined') return;

      const subItems = SUBPILL_CONFIG[currentPillar];
      if (!subItems || subItems.length === 0) return;

      const trackableIds = [];
      subItems.forEach(item => {
        const secId = (typeof SUBROUTE_SECTION_MAP !== 'undefined' && SUBROUTE_SECTION_MAP[item.id]) ? SUBROUTE_SECTION_MAP[item.id] : item.id;
        if (secId) trackableIds.push({ id: secId, subId: item.id, label: item.title });
      });

      if (currentPillar === 'careers') {
        trackableIds.push({ id: 'action-planner', subId: 'planner', label: '이번 주 준비 계획' });
      } else if (currentPillar === 'prep') {
        trackableIds.push({ id: 'recruitment-eligibility-checker', subId: 'checklist', label: '채용공고 메타데이터 연동' });
        // Pruned offer-disposable-calculator
        trackableIds.push({ id: 'situational-interview-guide', subId: 'interview', label: '상황면접 5선' });
        trackableIds.push({ id: 'future-tech-interview', subId: 'interview', label: '미래기술면접 3선' });
      } else if (currentPillar === 'grade') {
        trackableIds.push({ id: 'military-mechanics-reset', subId: 'guide', label: '군복무 4주 역학 리셋' });
      }

      let activeItem = null;
      let minDistance = Infinity;

      trackableIds.forEach(item => {
        const el = document.getElementById(item.id);
        if (el && !el.classList.contains('hidden')) {
          const rect = el.getBoundingClientRect();
          if (rect.top <= 250 && rect.bottom >= 100) {
            const distance = Math.abs(rect.top - 120);
            if (distance < minDistance) {
              minDistance = distance;
              activeItem = item;
            }
          }
        }
      });

      if (activeItem) {
        document.querySelectorAll('#sub-pill-container .sub-pill-btn').forEach(btn => {
          const sId = btn.getAttribute('data-sub');
          if (sId === activeItem.subId) {
            btn.className = 'sub-pill-btn shrink-0 whitespace-nowrap px-3 py-1.5 rounded-xl text-[13px] border transition-all bg-brand-600 text-white shadow-xs font-bold border-brand-600';
          } else {
            btn.className = 'sub-pill-btn shrink-0 whitespace-nowrap px-3 py-1.5 rounded-xl text-[13px] border transition-all bg-white text-ink-700 hover:bg-ink-100/80 border-ink-200 font-semibold';
          }
        });

        const breadcrumbCurrent = document.getElementById('breadcrumb-current');
        if (breadcrumbCurrent && !breadcrumbCurrent.dataset.locked) {
          breadcrumbCurrent.textContent = activeItem.label;
        }
      }
    }
  })();



  /* ==========================================================================
   * [v8.0 ENGINE] Tool 1: 단순보 실시간 손계산 오답 진단기
   * ========================================================================== */
  let beamSolverFailCounts = { I: 0, V: 0, M: 0, def: 0, def600: 0 };

  function isValidStrictNumber(str) {
    if (str === null || str === undefined) return false;
    const s = String(str).trim();
    if (s === '') return false;
    return /^[+-]?(\d+(\.\d*)?|\.\d+)([eE][+-]?\d+)?$/.test(s);
  }
  window.isValidStrictNumber = isValidStrictNumber;

  window.runBeamSolverDiagnosis = function() {
    let hasBlank = false;
    let hasFormatError = false;
    let hasCalculationError = false;

    // 1. 단면2차모멘트 I (정답: 3.125e9 mm⁴ = 3,125,000,000)
    const rawI = (document.getElementById('solver_input_I')?.value || '').trim();
    const isValidI = isValidStrictNumber(rawI);
    const valI = isValidI ? parseFloat(rawI) : NaN;
    const fbI = document.getElementById('solver_feedback_I');
    fbI.classList.remove('hidden', 'bg-emerald-50', 'text-emerald-800', 'border-emerald-200', 'bg-rose-50', 'text-rose-800', 'border-rose-200');

    let iPass = false;
    if (rawI === '') {
      hasBlank = true;
      fbI.className = 'text-[12px] p-2 rounded-lg leading-snug bg-amber-50 text-amber-800 border border-amber-200 block';
      fbI.innerHTML = '⚠️ <strong>미입력:</strong> 계산값을 입력해 주세요.';
    } else if (!isValidI || isNaN(valI) || valI <= 0) {
      hasFormatError = true;
      fbI.className = 'text-[12px] p-2 rounded-lg leading-snug bg-rose-50 text-rose-800 border border-rose-200 block';
      fbI.innerHTML = '❌ <strong>형식 오류:</strong> 올바른 양의 숫자를 입력해 주세요.';
    } else if (valI >= 3.09e9 && valI <= 3.16e9) {
      iPass = true;
      fbI.className = 'text-[12px] p-2 rounded-lg leading-snug bg-emerald-50 text-emerald-800 border border-emerald-200 block';
      fbI.innerHTML = '✅ <strong>정답:</strong> I = 3.125 &times; 10⁹ mm⁴ (단위 일치)';
    } else if (valI >= 0.00309 && valI <= 0.00316) {
      hasCalculationError = true;
      beamSolverFailCounts.I++;
      fbI.className = 'text-[12px] p-2 rounded-lg leading-snug bg-amber-50 text-amber-900 border border-amber-200 block';
      fbI.innerHTML = '⚠️ <strong>단위 확인:</strong> 0.003125는 m⁴ 단위입니다. mm⁴ 단위(10¹² 배)로 환산하여 3,125,000,000을 입력하세요.';
    } else if (Math.abs(valI - 3.125e6) < 1e5 || Math.abs(valI - 3.125e3) < 1e2) {
      hasCalculationError = true;
      beamSolverFailCounts.I++;
      fbI.className = 'text-[12px] p-2 rounded-lg leading-snug bg-rose-50 text-rose-800 border border-rose-200 block';
      fbI.innerHTML = '❌ <strong>단위 오차:</strong> mm와 m 환산(10&sup3; 또는 10&sup6; 배 차이)을 확인하세요. b=300mm, h=500mm로 직접 대입하세요.';
    } else {
      hasCalculationError = true;
      beamSolverFailCounts.I++;
      fbI.className = 'text-[12px] p-2 rounded-lg leading-snug bg-rose-50 text-rose-800 border border-rose-200 block';
      fbI.innerHTML = '❌ <strong>계산 오답:</strong> 직사각형 단면 모멘트 I = bh&sup3;/12 공식을 점검하세요.';
    }

    // 2. 최대 전단력 Vmax (정답: 60.0 kN)
    const rawV = (document.getElementById('solver_input_V')?.value || '').trim();
    const isValidV = isValidStrictNumber(rawV);
    const valV = isValidV ? parseFloat(rawV) : NaN;
    const fbV = document.getElementById('solver_feedback_V');
    fbV.classList.remove('hidden');
    let vPass = false;
    if (rawV === '') {
      hasBlank = true;
      fbV.className = 'text-[12px] p-2 rounded-lg leading-snug bg-amber-50 text-amber-800 border border-amber-200 block';
      fbV.innerHTML = '⚠️ <strong>미입력:</strong> 계산값을 입력해 주세요.';
    } else if (!isValidV || isNaN(valV)) {
      hasFormatError = true;
      fbV.className = 'text-[12px] p-2 rounded-lg leading-snug bg-rose-50 text-rose-800 border border-rose-200 block';
      fbV.innerHTML = '❌ <strong>형식 오류:</strong> 올바른 숫자를 입력해 주세요.';
    } else if (valV >= 59.4 && valV <= 60.6) {
      vPass = true;
      fbV.className = 'text-[12px] p-2 rounded-lg leading-snug bg-emerald-50 text-emerald-800 border border-emerald-200 block';
      fbV.innerHTML = '✅ <strong>정답:</strong> V_max = 60.0 kN (지점 반력 R_A)';
    } else if (Math.abs(valV - 120) < 2) {
      hasCalculationError = true;
      beamSolverFailCounts.V++;
      fbV.className = 'text-[12px] p-2 rounded-lg leading-snug bg-rose-50 text-rose-800 border border-rose-200 block';
      fbV.innerHTML = '❌ <strong>전단력 오답:</strong> 120 kN은 보의 총 하중(wL)입니다. 대칭 단순보 반력은 총 하중의 1/2인 60 kN입니다.';
    } else {
      hasCalculationError = true;
      beamSolverFailCounts.V++;
      fbV.className = 'text-[12px] p-2 rounded-lg leading-snug bg-rose-50 text-rose-800 border border-rose-200 block';
      fbV.innerHTML = '❌ <strong>오답:</strong> 단순보 지점 반력 R_A = wL/2 = (20 &times; 6)/2 공식을 확인하세요.';
    }

    // 3. 최대 휨모멘트 Mmax (정답: 90.0 kN·m)
    const rawM = (document.getElementById('solver_input_M')?.value || '').trim();
    const isValidM = isValidStrictNumber(rawM);
    const valM = isValidM ? parseFloat(rawM) : NaN;
    const fbM = document.getElementById('solver_feedback_M');
    fbM.classList.remove('hidden');
    let mPass = false;
    if (rawM === '') {
      hasBlank = true;
      fbM.className = 'text-[12px] p-2 rounded-lg leading-snug bg-amber-50 text-amber-800 border border-amber-200 block';
      fbM.innerHTML = '⚠️ <strong>미입력:</strong> 계산값을 입력해 주세요.';
    } else if (!isValidM || isNaN(valM)) {
      hasFormatError = true;
      fbM.className = 'text-[12px] p-2 rounded-lg leading-snug bg-rose-50 text-rose-800 border border-rose-200 block';
      fbM.innerHTML = '❌ <strong>형식 오류:</strong> 올바른 숫자를 입력해 주세요.';
    } else if (valM >= 89.1 && valM <= 90.9) {
      mPass = true;
      fbM.className = 'text-[12px] p-2 rounded-lg leading-snug bg-emerald-50 text-emerald-800 border border-emerald-200 block';
      fbM.innerHTML = '✅ <strong>정답:</strong> M_max = 90.0 kN·m';
    } else if (Math.abs(valM - 15) < 1 || Math.abs(valM - 30) < 1) {
      hasCalculationError = true;
      beamSolverFailCounts.M++;
      fbM.className = 'text-[12px] p-2 rounded-lg leading-snug bg-rose-50 text-rose-800 border border-rose-200 block';
      fbM.innerHTML = '❌ <strong>모멘트 오답:</strong> wL&sup2;/8 공식에서 경간 제곱(L&sup2; = 6&sup2; = 36)이 누락되었는지 확인하세요.';
    } else {
      hasCalculationError = true;
      beamSolverFailCounts.M++;
      fbM.className = 'text-[12px] p-2 rounded-lg leading-snug bg-rose-50 text-rose-800 border border-rose-200 block';
      fbM.innerHTML = '❌ <strong>오답:</strong> M_max = wL&sup2;/8 = (20 &times; 36)/8 공식을 확인하세요.';
    }

    // 4. 최대 처짐 delta_max (정답: 4.32 mm)
    const rawDef = (document.getElementById('solver_input_def')?.value || '').trim();
    const isValidDef = isValidStrictNumber(rawDef);
    const valDef = isValidDef ? parseFloat(rawDef) : NaN;
    const fbDef = document.getElementById('solver_feedback_def');
    fbDef.classList.remove('hidden');
    let defPass = false;
    if (rawDef === '') {
      hasBlank = true;
      fbDef.className = 'text-[12px] p-2 rounded-lg leading-snug bg-amber-50 text-amber-800 border border-amber-200 block';
      fbDef.innerHTML = '⚠️ <strong>미입력:</strong> 계산값을 입력해 주세요.';
    } else if (!isValidDef || isNaN(valDef)) {
      hasFormatError = true;
      fbDef.className = 'text-[12px] p-2 rounded-lg leading-snug bg-rose-50 text-rose-800 border border-rose-200 block';
      fbDef.innerHTML = '❌ <strong>형식 오류:</strong> 올바른 숫자를 입력해 주세요.';
    } else if (valDef >= 4.27 && valDef <= 4.37) {
      defPass = true;
      fbDef.className = 'text-[12px] p-2 rounded-lg leading-snug bg-emerald-50 text-emerald-800 border border-emerald-200 block';
      fbDef.innerHTML = '✅ <strong>정답:</strong> δ_max = 4.32 mm';
    } else if (Math.abs(valDef - 0.00432) < 0.0001) {
      hasCalculationError = true;
      beamSolverFailCounts.def++;
      fbDef.className = 'text-[12px] p-2 rounded-lg leading-snug bg-amber-50 text-amber-900 border border-amber-200 block';
      fbDef.innerHTML = '⚠️ <strong>단위 확인:</strong> 0.00432는 m 단위입니다. mm 단위(&times;1,000)로 환산하여 4.32를 입력하세요.';
    } else {
      hasCalculationError = true;
      beamSolverFailCounts.def++;
      fbDef.className = 'text-[12px] p-2 rounded-lg leading-snug bg-rose-50 text-rose-800 border border-rose-200 block';
      fbDef.innerHTML = '❌ <strong>처짐 오답:</strong> 탄성계수 E_c = 25,000 MPa = 2.5&times;10⁷ kN/m&sup2; 단위와 분모분자 단위 일치를 확인하세요.';
    }

    // 5. 높이 600mm 처짐 (정답: 2.50 mm)
    const rawDef600 = (document.getElementById('solver_input_def600')?.value || '').trim();
    const isValidDef600 = isValidStrictNumber(rawDef600);
    const valDef600 = isValidDef600 ? parseFloat(rawDef600) : NaN;
    const fbDef600 = document.getElementById('solver_feedback_def600');
    fbDef600.classList.remove('hidden');
    let def600Pass = false;
    if (rawDef600 === '') {
      hasBlank = true;
      fbDef600.className = 'text-[12px] p-2 rounded-lg leading-snug bg-amber-50 text-amber-800 border border-amber-200 block';
      fbDef600.innerHTML = '⚠️ <strong>미입력:</strong> 계산값을 입력해 주세요.';
    } else if (!isValidDef600 || isNaN(valDef600)) {
      hasFormatError = true;
      fbDef600.className = 'text-[12px] p-2 rounded-lg leading-snug bg-rose-50 text-rose-800 border border-rose-200 block';
      fbDef600.innerHTML = '❌ <strong>형식 오류:</strong> 올바른 숫자를 입력해 주세요.';
    } else if (valDef600 >= 2.45 && valDef600 <= 2.55) {
      def600Pass = true;
      fbDef600.className = 'text-[12px] p-2 rounded-lg leading-snug bg-emerald-50 text-emerald-800 border border-emerald-200 block';
      fbDef600.innerHTML = '✅ <strong>정답:</strong> δ_600 = 2.50 mm (4.32 &times; (5/6)&sup3;)';
    } else {
      hasCalculationError = true;
      beamSolverFailCounts.def600++;
      fbDef600.className = 'text-[12px] p-2 rounded-lg leading-snug bg-rose-50 text-rose-800 border border-rose-200 block';
      fbDef600.innerHTML = '❌ <strong>오답:</strong> 처짐은 높이의 세제곱(h&sup3;)에 반비례합니다. (500/600)&sup3; = 0.5787 배를 곱하세요.';
    }

    // 전체 판정 배너 업데이트
    const banner = document.getElementById('solver_overall_banner');
    banner.classList.remove('hidden');
    const allPass = iPass && vPass && mPass && defPass && def600Pass;
    const allBlank = !rawI && !rawV && !rawM && !rawDef && !rawDef600;

    if (allPass) {
      window._beamVerifiedValues = {
        I: rawI,
        V: rawV,
        M: rawM,
        def: rawDef,
        def600: rawDef600,
        status: '완주 (5개 전원 정답)'
      };
      window._beamVerifiedSnapshot = [rawI, rawV, rawM, rawDef, rawDef600].join('|');
      banner.className = 'mt-4 p-4 rounded-xl text-xs sm:text-sm leading-relaxed bg-emerald-50 border border-emerald-300 text-emerald-950 font-medium block';
      banner.innerHTML = '<span class="font-black text-emerald-800 text-sm block mb-1">🎉 5개 항목 전원 정답 허용범위 일치!</span>' +
        '계산값이 학습용 정답 허용범위 안에 있습니다. <strong>본 결과는 비균열 선형탄성 해석 결과이며 실제 RC 사용성 설계 판정은 아닙니다.</strong> (실무 RC 설계에서는 균열단면 I_e 및 장기처짐 크리프 계수를 필히 반영해야 합니다).' +
        '<div class="mt-3 pt-2.5 border-t border-emerald-200 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5"><div><span class="font-extrabold text-xs text-emerald-900 block">학습 결과를 복습 노트로 저장하시겠습니까?</span><span class="text-[11.5px] text-emerald-800">계산 연습 결과를 이번 주 준비 계획표에 담아 복습 일정을 세웁니다. (입력값 수정 시 재검산 필요)</span></div><button type="button" onclick="saveLabCompletionRecord(\'beam\', \'단순보 비균열 탄성 처짐 손계산 실습 완주\')" class="shrink-0 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white font-bold text-xs shadow-xs transition cursor-pointer"><i class="fa-solid fa-bookmark text-[11px]"></i><span>📝 이번 주 복습 과제에 추가 & 계획표 이동</span></button></div>';
    } else if (allBlank) {
      window._beamVerifiedSnapshot = null;
      window._beamVerifiedValues = null;
      banner.className = 'mt-4 p-4 rounded-xl text-xs sm:text-sm leading-relaxed bg-amber-50 border border-amber-200 text-amber-950 font-medium block';
      banner.innerHTML = '<span class="font-black text-amber-800 text-sm block mb-1">ℹ️ 계산값을 입력해 주세요.</span>각 항목의 빈칸에 손계산 결과를 입력하신 후 [실시간 정답 및 오차 진단하기]를 눌러 검산하세요.';
    } else if (hasBlank && !hasCalculationError && !hasFormatError) {
      window._beamVerifiedSnapshot = null;
      window._beamVerifiedValues = null;
      banner.className = 'mt-4 p-4 rounded-xl text-xs sm:text-sm leading-relaxed bg-amber-50 border border-amber-200 text-amber-950 font-medium block';
      banner.innerHTML = '<span class="font-black text-amber-800 text-sm block mb-1">⚠️ 아직 입력되지 않은 항목이 있습니다.</span>모든 빈칸에 계산값을 입력하신 후 전체 진단을 완료해 주세요.';
    } else {
      window._beamVerifiedSnapshot = null;
      window._beamVerifiedValues = null;
      banner.className = 'mt-4 p-4 rounded-xl text-xs sm:text-sm leading-relaxed bg-rose-50 border border-rose-200 text-rose-950 font-medium block';
      banner.innerHTML = '<span class="font-black text-rose-800 text-sm block mb-1">⚠️ 오답 항목이 존재합니다. 위 각 항목별 피드백 메시지를 확인하세요.</span>' +
        '단위계(m vs mm, kN vs N, MPa) 및 공식 대입 순서를 점검해 보시기 바랍니다.';
    }

    // 오답 항목 발생 시 검산 시도 증가 및 힌트 서랍 자동 오픈
    if (hasCalculationError || hasFormatError) {
      beamSolverTotalAttempts = (beamSolverTotalAttempts || 0) + 1;
    }
    const currentFailedItems = [iPass, vPass, mPass, defPass, def600Pass].filter(p => !p).length;
    const hintDrawer = document.getElementById('solver_hint_drawer');
    if (hintDrawer && !allBlank && (hasCalculationError || hasFormatError) && (currentFailedItems >= 2 || beamSolverTotalAttempts >= 2)) {
      hintDrawer.classList.remove('hidden');
      hintDrawer.open = true;
    }

    // 검산 실행 시 자동 임시 저장
    saveBeamDraft();
  };

  let beamSolverTotalAttempts = 0;

  window.toggleBeamHintManual = function() {
    const hintDrawer = document.getElementById('solver_hint_drawer');
    const hintBtn = document.getElementById('solver_hint_btn');
    if (!hintDrawer) return;
    hintDrawer.classList.remove('hidden');
    hintDrawer.open = !hintDrawer.open;
    if (hintBtn && typeof hintBtn.setAttribute === 'function') hintBtn.setAttribute('aria-expanded', hintDrawer.open ? 'true' : 'false');
  };

  function saveBeamDraft() {
    const draft = {
      I: (document.getElementById('solver_input_I')?.value || '').trim(),
      V: (document.getElementById('solver_input_V')?.value || '').trim(),
      M: (document.getElementById('solver_input_M')?.value || '').trim(),
      def: (document.getElementById('solver_input_def')?.value || '').trim(),
      def600: (document.getElementById('solver_input_def600')?.value || '').trim(),
      savedAt: new Date().toLocaleTimeString('ko-KR', { hour: '2-digit', minute: '2-digit' })
    };
    const statusEl = document.getElementById('solver_draft_status');
    if (draft.I || draft.V || draft.M || draft.def || draft.def600) {
      safeStorage.setItem('civil_nav_beam_draft', JSON.stringify(draft));
      if (statusEl) statusEl.innerText = '💾 자동 저장됨 (' + draft.savedAt + ')';
    } else {
      safeStorage.removeItem('civil_nav_beam_draft');
      if (statusEl) statusEl.innerText = '';
    }
  }
  window.saveBeamDraft = saveBeamDraft;

  function restoreBeamDraft() {
    try {
      const raw = safeStorage.getItem('civil_nav_beam_draft');
      const statusEl = document.getElementById('solver_draft_status');
      if (!raw) {
        ['I', 'V', 'M', 'def', 'def600'].forEach(k => {
          const el = document.getElementById('solver_input_' + k);
          if (el) el.value = '';
        });
        if (statusEl) statusEl.innerText = '';
        return;
      }
      const draft = JSON.parse(raw);
      if (!draft || (!draft.I && !draft.V && !draft.M && !draft.def && !draft.def600)) {
        safeStorage.removeItem('civil_nav_beam_draft');
        ['I', 'V', 'M', 'def', 'def600'].forEach(k => {
          const el = document.getElementById('solver_input_' + k);
          if (el) el.value = '';
        });
        if (statusEl) statusEl.innerText = '';
        return;
      }
      let restoredAny = false;
      ['I', 'V', 'M', 'def', 'def600'].forEach(k => {
        const el = document.getElementById('solver_input_' + k);
        if (el && draft[k] && !el.value) {
          el.value = draft[k];
          restoredAny = true;
        }
      });
      if (statusEl && restoredAny) {
        statusEl.innerText = '📂 임시 저장 복원됨 (' + (draft.savedAt || '') + ')';
      }
    } catch(e) {}
  }
  window.restoreBeamDraft = restoreBeamDraft;

  function handleBeamSolverInputChange() {
    saveBeamDraft();
    if (window._beamVerifiedSnapshot) {
      const curSnap = ['I', 'V', 'M', 'def', 'def600']
        .map(k => (document.getElementById('solver_input_' + k)?.value || '').trim())
        .join('|');
      if (curSnap !== window._beamVerifiedSnapshot) {
        window._beamVerifiedSnapshot = null;
        window._beamVerifiedValues = null;
        const banner = document.getElementById('solver_overall_banner');
        if (banner && !banner.classList.contains('hidden')) {
          banner.className = 'mt-4 p-4 rounded-xl text-xs sm:text-sm leading-relaxed bg-amber-50 border border-amber-300 text-amber-950 font-medium block';
          banner.innerHTML = '<span class="font-black text-amber-800 text-sm block mb-1">ℹ️ 입력값이 수정되었습니다 (재검산 필요)</span>' +
            '정답 판정 이후 입력값이 변경되었습니다. <strong>[실시간 정답 및 오차 진단하기]</strong> 버튼을 다시 눌러 검산을 완료해야 복습 노트에 저장할 수 있습니다.';
        }
      }
    }
  }

  function initBeamSolverAutoSave() {
    ['solver_input_I', 'solver_input_V', 'solver_input_M', 'solver_input_def', 'solver_input_def600'].forEach(id => {
      const el = document.getElementById(id);
      if (el && !el._hasAutoSaveListener) {
        el._hasAutoSaveListener = true;
        el.addEventListener('input', handleBeamSolverInputChange);
      }
    });
  }
  window.initBeamSolverAutoSave = initBeamSolverAutoSave;

  window.resetBeamSolver = function() {
    ['solver_input_I', 'solver_input_V', 'solver_input_M', 'solver_input_def', 'solver_input_def600'].forEach(id => {
      const el = document.getElementById(id);
      if (el) el.value = '';
    });
    ['solver_feedback_I', 'solver_feedback_V', 'solver_feedback_M', 'solver_feedback_def', 'solver_feedback_def600', 'solver_overall_banner'].forEach(id => {
      const el = document.getElementById(id);
      if (el) { el.classList.add('hidden'); el.innerHTML = ''; }
    });
    beamSolverFailCounts = { I: 0, V: 0, M: 0, def: 0, def600: 0 };
    beamSolverTotalAttempts = 0;
    window._beamVerifiedSnapshot = null;
    window._beamVerifiedValues = null;
    window._lastSavedBeamSnapshot = null;
    safeStorage.removeItem('civil_nav_beam_draft');
    const statusEl = document.getElementById('solver_draft_status');
    if (statusEl) statusEl.innerText = '';
    const hintDrawer = document.getElementById('solver_hint_drawer');
    if (hintDrawer) {
      hintDrawer.open = false;
      hintDrawer.classList.add('hidden');
    }
  };

  /* ==========================================================================
   * [v8.0 ENGINE] Tool 3: 실질 월 가처분소득 계산기
   * ========================================================================== */
  window.calculateDisposableIncome = function() {
    // 음수 입력 자동 보정 (최소 0 이상)
    ['calc_gross_salary', 'calc_taxfree', 'calc_rent', 'calc_food', 'calc_commute', 'calc_fixed'].forEach(function(id) {
      const el = document.getElementById(id);
      if (el && el.value !== '') {
        const v = parseFloat(el.value);
        if (isNaN(v) || v < 0) {
          el.value = Math.max(0, isNaN(v) ? 0 : v);
        }
      }
    });

    const gross = Math.max(0, parseFloat(document.getElementById('calc_gross_salary')?.value) || 0);
    const taxfreeEl = document.getElementById('calc_taxfree');
    let rawTaxfree = Math.max(0, parseFloat(taxfreeEl?.value) || 0);
    if (gross > 0 && rawTaxfree > gross) {
      rawTaxfree = gross;
      if (taxfreeEl) taxfreeEl.value = gross;
    }
    const taxfree = rawTaxfree;
    const rent = Math.max(0, parseFloat(document.getElementById('calc_rent')?.value) || 0);
    const food = Math.max(0, parseFloat(document.getElementById('calc_food')?.value) || 0);
    const commute = Math.max(0, parseFloat(document.getElementById('calc_commute')?.value) || 0);
    const fixed = Math.max(0, parseFloat(document.getElementById('calc_fixed')?.value) || 0);

    // 대한민국 4대보험(약 9.4%) + 근로소득세 간이세액표 누진공제 원리를 반영한 초과누진공제 모델
    // 구간별 한계공제율 적용으로 급여 상승 시 실수령액의 단조 증가(Monotonic Increase) 보장
    // 0 ~ 300만 원: 11%
    // 300 ~ 400만 원: 33만 원 + (300만 원 초과분의 15%)
    // 400 ~ 500만 원: 48만 원 + (400만 원 초과분의 19%)
    // 500만 원 초과: 67만 원 + (500만 원 초과분의 24%)
    const taxable = Math.max(0, gross - taxfree);
    let tax = 0;
    if (taxable <= 300) {
      tax = Math.round(taxable * 0.11);
    } else if (taxable <= 400) {
      tax = Math.round(33 + (taxable - 300) * 0.15);
    } else if (taxable <= 500) {
      tax = Math.round(48 + (taxable - 400) * 0.19);
    } else {
      tax = Math.round(67 + (taxable - 500) * 0.24);
    }

    const net = Math.max(0, gross - tax);
    const expenses = rent + food + commute + fixed;
    const balance = net - expenses; // 실제 월수지 (적자 발생 가능)
    const disposable = Math.max(0, balance); // 저축 가능 여력 (음수 불가)
    const annualSavings = disposable * 12;

    document.getElementById('disp_gross').innerText = gross.toLocaleString() + '만 원';
    document.getElementById('disp_tax').innerText = '- ' + tax.toLocaleString() + '만 원';
    document.getElementById('disp_net').innerText = net.toLocaleString() + '만 원';
    document.getElementById('disp_expenses').innerText = '- ' + expenses.toLocaleString() + '만 원';

    const dispFinalEl = document.getElementById('disp_final');
    const dispAnnualEl = document.getElementById('disp_annual');

    if (balance < 0) {
      const deficit = Math.abs(balance);
      dispFinalEl.className = 'text-base sm:text-xl font-black text-rose-600';
      dispFinalEl.innerText = '- ' + deficit.toLocaleString() + '만 원 (월 적자)';
      dispAnnualEl.className = 'text-xs sm:text-sm font-bold text-rose-600';
      dispAnnualEl.innerText = '0만 원 (연간 ' + (deficit * 12).toLocaleString() + '만 원 적자 상태)';
    } else {
      dispFinalEl.className = 'text-base sm:text-xl font-black text-emerald-600';
      dispFinalEl.innerText = disposable.toLocaleString() + '만 원';
      dispAnnualEl.className = 'text-xs sm:text-sm font-bold text-ink-700';
      dispAnnualEl.innerText = '약 ' + annualSavings.toLocaleString() + '만 원';
    }
  };

  window.setPresetIncome = function(type) {
    if (type === 'site') {
      // 대형 시공사: 초봉 5,800만선 (월 480만), 숙식 무료(주거 0, 식비 10), 자차/유류 25, 고정비 30
      document.getElementById('calc_gross_salary').value = 485;
      document.getElementById('calc_rent').value = 0;
      document.getElementById('calc_food').value = 10;
      document.getElementById('calc_commute').value = 25;
      document.getElementById('calc_fixed').value = 30;
    } else if (type === 'design') {
      // 설계사: 초봉 4,300만선 (월 358만), 서울 자취 월세 65, 식비 45, 대중교통 10, 고정비 30
      document.getElementById('calc_gross_salary').value = 358;
      document.getElementById('calc_rent').value = 65;
      document.getElementById('calc_food').value = 45;
      document.getElementById('calc_commute').value = 10;
      document.getElementById('calc_fixed').value = 30;
    } else if (type === 'public') {
      // 공기업: 초봉 4,200만선 (월 350만), 사택/기숙사 월 10, 식비 25, 교통 15, 고정비 30
      document.getElementById('calc_gross_salary').value = 350;
      document.getElementById('calc_rent').value = 10;
      document.getElementById('calc_food').value = 25;
      document.getElementById('calc_commute').value = 15;
      document.getElementById('calc_fixed').value = 30;
    }
    calculateDisposableIncome();
  };


    // Backward-compatible switchMainTab bridge
  function switchMainTab(tabKey, targetSubId, shouldScroll = true) {
    let pillar = 'careers';
    if (tabKey === 'prep') pillar = 'prep';
    else if (tabKey === 'learn' || tabKey === 'archive') pillar = 'learn';
    else if (tabKey === 'grade') pillar = 'grade';
    else if (tabKey === 'all') pillar = 'all';
    else if (tabKey === 'lifecycle') {
      pillar = 'careers';
      targetSubId = 'career-lifecycle';
    } else if (tabKey === 'interview') {
      pillar = 'prep';
      targetSubId = 'interview-cheatsheet';
    } else if (tabKey === 'explorer') {
      pillar = 'careers';
      targetSubId = 'explorer';
    } else if (tabKey === 'paths') {
      pillar = 'careers';
    }

    if (targetSubId) {
      const cleanSub = targetSubId.replace('#', '').trim();
      for (const [p, ids] of Object.entries(TAB_SECTIONS_MAP)) {
        if (p === 'all' || p === 'paths' || p === 'explorer' || p === 'archive') continue;
        if (ids.includes(cleanSub)) {
          pillar = p;
          targetSubId = cleanSub;
          break;
        }
      }
    }

    const newHash = targetSubId ? `#/${pillar}#${targetSubId}` : `#/${pillar}`;
    if (window.location.hash === newHash) {
      handleHashRoute();
    } else {
      window.location.hash = newHash;
    }
  }
  window.switchMainTab = switchMainTab;

  // Disable browser automatic scroll restoration to prevent conflicts with manual restoration
  if (typeof window !== 'undefined' && window.history && 'scrollRestoration' in window.history) {
    window.history.scrollRestoration = 'manual';
  }

  // Attach Router Event Listeners with Tick Deduplication
  let isRoutingTick = false;
  let lastRouteHash = null;

  function triggerHashRoute(force = false) {
    const currentHash = window.location.hash || '';
    if (!force && isRoutingTick && lastRouteHash === currentHash) {
      return;
    }
    window._lastVisitedRoute = lastRouteHash;
    isRoutingTick = true;
    lastRouteHash = currentHash;
    try {
      if (typeof handleHashRoute === 'function') handleHashRoute();
    } finally {
      Promise.resolve().then(() => {
        isRoutingTick = false;
      });
    }
  }

  // Single source of truth: hashchange handles all navigation including browser back/forward
  window.addEventListener('hashchange', () => triggerHashRoute());

  /* ------------------------------------------------------------------
   * 0. 학년별 맞춤 추천 로드맵 데이터 및 탭 핸들러
   * ------------------------------------------------------------------ */
  const GRADE_ROADMAP_DATA = {
    g12: {
      tag: '1~2학년 · 복학생 · 문과 전입생',
      title: '방황을 멈추고 8대 부서와 전공 지도를 눈에 익히는 시기',
      seniorTip: '역학 첫 수업을 듣고 생소하거나 어렵게 느껴지셨나요? 지극히 자연스러운 과정입니다. 모든 유도 과정을 처음부터 완벽히 외울 필요는 없으나, 공식이 나타내는 물리적 현상, 단위(Dimension), 적용 조건(한계)은 명확히 설명할 수 있어야 합니다. 기출문제는 단순 정답 암기가 아니라 개념 이해를 점검하고 풀이 정확도를 높이는 훈련 도구로 활용하며, 계산기는 보조 도구일 뿐 입력값과 결과의 물리적 타당성은 엔지니어 자신의 몫입니다. 역학이 일시적으로 어렵다고 전공 이탈을 성급히 결론짓기보다, 물(수자원), 흙(지반), 콘크리트(구조), 도로, 건설관리 등 다양한 세부 전공을 폭넓게 탐색해 보세요.',
      actions: [
        '공식의 물리적 의미, 단위 검산, 적용 한계를 정리하는 나만의 공학 계산 노트 습관 만들기',
        '설계사 8대 부서 탐색기를 둘러보고 흥미 있는 세부 전공 분야 1~2개 파악하기',
        '방학 기간을 활용해 기초 전공 선수과목 보완 및 공통 기초 자격 점검하기'
      ],
      links: [
        { label: '📐 설계사 8대 부서 탐색기', href: '#explorer', cls: 'bg-brand-500 text-white' },
        { label: '🎖️ 군 복무·복학 4주 역학 리셋', href: '#military-bridge-guide', cls: 'bg-emerald-600 text-white' },
        { label: '💡 탈토·피보팅 4대 대안', href: '#pivoting-guide', cls: 'bg-amber-100 text-amber-800' }
      ]
    },
    g3: {
      tag: '3학년 · 본격 스펙 빌드업기',
      title: '진로 방향(시공/설계/공기업)을 확정하고 기사 준비에 돌입하는 시기',
      seniorTip: '가장 바쁘고 중요한 분기점입니다. 시공(현장) vs 설계(오피스) vs 공기업(워라밸) 중 내 성향을 확실히 결정해야 수강신청과 자격증 로드맵이 잡힙니다. 3학년 2학기 겨울방학부터는 본격적으로 토목기사 필기 준비에 집중할 것을 강력히 권장합니다.',
      actions: [
        '12문항 진로 선호 탐색으로 1순위 진로(시공/설계/공기업) 검토하기',
        '어학 성적(토익 800+ or 토스 AL/IH) 3학년 겨울방학 전 완성하기',
        '관심 부서 심화 전공(철근콘크리트, 토질역학, 도로공학 등) 집중 수강'
      ],
      links: [
        { label: '🎯 12문항 진로 선호 탐색', href: 'javascript:openQuizModal()', cls: 'bg-brand-500 text-white' },
        { label: '📊 토목기사 모의 점수 진단기', href: '#civil-pe-planner', cls: 'bg-emerald-600 text-white' },
        { label: '📈 연봉·커리어 수명 곡선', href: '#career-lifecycle', cls: 'bg-emerald-100 text-emerald-800' }
      ]
    },
    g4: {
      tag: '4학년 & 취준 졸업생 · 실전 공채 돌파',
      title: '전공 핵심 질문 점검과 준비도 확인으로 실전 전형을 체계적으로 준비하는 시기',
      seniorTip: '발등에 불 떨어진 취준생 여러분, 서류 마감과 면접 전형이 코앞입니다! 시공사는 현장 적응력과 직무 열정, 설계사는 구조/토질 역학과 프로그램, 공기업은 전공 필기와 NCS가 당락을 가릅니다. 전공 핵심 개념 점검과 취업 준비 점검표로 마지막 빈틈을 확인하세요.',
      actions: [
        '나의 취준 스펙 계산기로 내 정량 점수(100점 만점) 확인 및 미준비 항목 확인',
        '지원 기업별(시공/설계/공기업) 전공 핵심 개념 점검 면접 연습문제 12선 완벽 숙지',
        '자소서에 녹여낼 직무 키워드(BIM, 연약지반, 수화열, 지하연속벽 등) 정리'
      ],
      links: [
        { label: '📝 전공 핵심 면접 연습문제 보기', href: '#interview-cheatsheet', cls: 'bg-brand-500 text-white' },
        { label: '📊 나의 취준 스펙 계산기', href: '#spec-checklist', cls: 'bg-emerald-600 text-white' }
      ]
    },
    pivot: {
      tag: '문과 출신 & 전공 비적합 · 탈토 피보팅',
      title: '토목 공학 백그라운드를 무기로 IT·금융·안전 시장을 선점하는 전략',
      seniorTip: '수학·역학 계산이 적성에 맞지 않더라도 학부에서 익힌 도면 해독과 엔지니어링 기초 지식은 다양한 인접 직무에서 유용하게 활용됩니다. ConTech IT, 부동산 PF 기술실사, 건설사 공무·계약, 안전·ESG 분야는 공학 기초 위에 문서·법규·데이터 역량을 결합하여 진입할 수 있는 현실적인 진로입니다.',
      actions: [
        '피보팅 4대 트랙(ConTech, 부동산PF, 대기업안전/ESG, 변리사/감평사) 분석',
        '타겟 분야 우대 자격증(건설안전기사, 투자자산운용사, 공인중개사 등) 파악',
        '문과 교차지원 & 비전공 출신 3대 학습 가이드 확인'
      ],
      links: [
        { label: '💡 탈토 & 피보팅 4대 가이드', href: '#pivoting-guide', cls: 'bg-amber-500 text-white' },
        { label: '🧭 3대 메인 진로 비교', href: '#paths', cls: 'bg-ink-900 text-white' }
      ]
    }
  };

  window.selectGradeTab = function(gradeKey) {
    const data = GRADE_ROADMAP_DATA[gradeKey];
    if (!data) return;

    // 탭 버튼 스타일 갱신
    const btnIds = ['g12', 'g3', 'g4', 'pivot'];
    btnIds.forEach(k => {
      const btn = document.getElementById('grade-btn-' + k);
      if (!btn) return;
      if (k === gradeKey) {
        btn.className = 'grade-tab-btn active text-left p-2.5 sm:p-3 rounded-2xl border transition-all duration-200 bg-brand-50 border-brand-300 text-brand-950 shadow-xs ring-2 ring-brand-400/20';
      } else {
        btn.className = 'grade-tab-btn text-left p-2.5 sm:p-3 rounded-2xl border transition-all duration-200 bg-white hover:bg-ink-50/80 border-ink-200 text-ink-700';
      }
    });

    const box = document.getElementById('grade-content-box');
    if (!box) return;

    const actionItems = data.actions.map(a => 
      '<li class="flex items-start gap-2 text-[14.5px] sm:text-[15px] leading-relaxed text-ink-800"><span class="text-brand-600 font-bold shrink-0 mt-0.5">✔</span><span>' + a + '</span></li>'
    ).join('');

    const linkButtons = data.links.map(l => {
      const isRoute = l.href.indexOf('#/') === 0;
      const isHash = !isRoute && l.href.startsWith('#');
      const clickAttr = isHash ? 'onclick="switchMainTab(null, \'' + l.href.replace('#', '') + '\'); return false;"' : '';
      const hrefAttr = isHash ? '#/all' + l.href : l.href;
      return '<a href="' + hrefAttr + '" ' + clickAttr + ' class="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold shadow-soft transition hover:-translate-y-0.5 ' + l.cls + '">' +
        l.label + ' <i class="fa-solid fa-chevron-right text-[10px] opacity-70"></i></a>';
    }).join('');

    box.innerHTML = 
      '<div class="flex items-center justify-between gap-2 mb-2">' +
        '<span class="text-xs sm:text-[12.5px] font-bold text-brand-700 px-2.5 py-1 rounded-full bg-brand-50 border border-brand-200">' + data.tag + '</span>' +
      '</div>' +
      '<h4 class="text-base sm:text-lg font-bold text-ink-900 mb-2">' + data.title + '</h4>' +
      '<p class="text-[15px] sm:text-base text-ink-800 leading-[1.75] mb-3.5 bg-white p-3.5 sm:p-4 rounded-xl border border-ink-200/80">💬 <strong class="font-bold text-ink-900">선배의 실전 조언:</strong> ' + data.seniorTip + '</p>' +
      '<div class="mb-4">' +
        '<p class="text-xs sm:text-[13px] font-bold text-ink-700 uppercase tracking-wider mb-2">지금 당장 실천할 3대 액션 플랜</p>' +
        '<ul class="space-y-2">' + actionItems + '</ul>' +
      '</div>' +
      '<div class="flex flex-wrap gap-2 pt-3 border-t border-ink-200/80">' + linkButtons + '</div>';
  };

  'use strict';

  /* ------------------------------------------------------------------
   * 1. 데이터 : 설계사 8대 세부 부서
   * ------------------------------------------------------------------ */
  const CATEGORIES = [
    { id: 'all',        label: '전체',              icon: '🧭' },
    { id: 'road',       label: '도로 및 공항',      icon: '🛣️' },
    { id: 'structure',  label: '구조 및 터널',      icon: '🏗️' },
    { id: 'geotech',    label: '토질 및 지반',      icon: '⛰️' },
    { id: 'water',      label: '수자원 & 상하수도', icon: '💧' }
  ];

  const DEPARTMENTS = [
    /* ---------------- 도로 및 공항 ---------------- */
    {
      id: 'road_main',
      cat: 'road', icon: '🛣️',
      name: '도로부 (노선·선형 설계)',
      tagline: '땅 위에 길의 뼈대를 그리는 총괄 부서',
      summary: '지형·법규·비용을 동시에 만족하는 노선을 찾아 평면·종단·횡단으로 확정합니다. 설계사에서 인원이 가장 많은 대표 부서이며, 구조·토질·배수 등 타 부서 성과품을 통합하는 PM 역할을 맡습니다.',
      jobs: [
        '노선 대안 비교 및 최적 선형(평면·종단) 계획',
        '토공 물량(절토·성토) 산정과 사토·유용 계획',
        '교차로·인터체인지(IC) 계획, 도로 부속시설 배치 및 도로배수·지하차도 침수위험 검토(2026.10.02 개정)',
        '타 부서(구조·지반·배수) 성과 취합 및 종합 도면 납품'
      ],
      programs: ['AutoCAD', 'Civil 3D', 'OpenRoads Designer', 'RoadProject / RD', 'Excel'],
      keywords: ['거시적 조율을 잘하는 분', '전체 그림을 먼저 보는 리더형', '유관 부서 협의가 두렵지 않은 분', '지형 공간 감각이 뛰어난 분'],
      courses: ['도로공학', '측량학 및 실습', '교통공학', '토목계획학'],
      task: 'Civil 3D를 활용한 노선 평면·종단 선형 모델링 및 도로배수(지역별 강우·설계빈도, 1·2종 지하차도 침수검토) 실습',
      ratings: { night: 4, pe: 5, trip: 3 },
      note: '설계사 취업 시 가장 문이 넓고, 사업 전체 흐름과 PM 역량을 배우기 좋은 입구 부서입니다.',
      tips: [
        '도로부는 설계사 내에서 프로젝트 총괄(PM)을 맡는 비중이 높아, 사업 종합 관리 역량을 쌓기에 유리하다는 실무 평가가 많습니다. <span class="text-ink-500 font-normal">[작성자 실무 참고 의견 (공식 직무기술서 및 엔지니어링 실무 종합)]</span>',
        '<strong>[2026.10.02 도로배수설계기준 개정 반영]</strong> 기후변화 대응을 위해 지역별 강우 특성과 설계빈도를 강화하고 1·2종 지하차도의 침수위험 검토를 의무화한 최신 기준(<a href="https://kcsc.re.kr/board/notdetail/9891" target="_blank" rel="noopener noreferrer" class="text-brand-600 underline font-bold">KCSC 도로설계기준 개정 고시 ↗</a>)을 숙지하면 실무 면접에서 큰 강점이 됩니다.',
        '신입 채용 시 <strong>Civil 3D나 AutoCAD 기본 툴 다뤄본 경험</strong>과 대외활동에서의 조율 능력을 강하게 어필하면 큰 가점을 받습니다.'
      ]
    },
    {
      id: 'rail_airport',
      cat: 'road', icon: '🚇',
      name: '철도 · 공항 시설부',
      tagline: 'GTX, 고속철도 궤도와 활주로 초정밀 선형',
      summary: '활주로·계류장 및 KTX·GTX 등 철도 궤도의 선형과 노반을 설계합니다. 도로보다 허용 오차가 훨씬 작고 차량 동역학·신호·전력과의 복합 인터페이스가 중요합니다.',
      jobs: [
        '철도 궤도 선형(곡선반경·캔트·구배) 및 노반 계획',
        '정거장 환승 시스템 및 환승센터 입체 계획',
        '활주로·유도로·계류장 평면 및 포장 두께 설계',
        '국내외 철도·항공 설계기준 검토 및 시스템 인터페이스'
      ],
      programs: ['AutoCAD', 'Civil 3D', 'Bentley Rail Track / PowerRail', 'FAARFIELD', 'MIDAS'],
      keywords: ['정밀한 선형 계산을 좋아하는 분', '대규모 국책·민자사업(BTO) 선호', '기계·전기 복합 시스템 연계 이해', '희소성 높은 분야를 원하는 분'],
      courses: ['철도공학', '측량학 및 GIS', '도로공학', '응용역학'],
      task: '철도 궤도 캔트(Cant) 및 곡선반경 설계기준(KDS) 검토',
      ratings: { night: 4, pe: 5, trip: 3 },
      note: 'GTX 등 광역급행철도 및 도심 철도 지하화 사업 추진으로 관련 과업 수요가 지속되며, 철도기술사의 전문적 희소성이 높습니다.',
      tips: [
        '국가 철도망 구축 계획 등 대형 공공 인프라 사업 발주 시기에 따라 <strong>수주 안정성이 우수하게 유지되는 경향</strong>이 있는 전문 부서입니다.',
        '철도기술사는 <a href="https://www.q-net.or.kr" target="_blank" rel="noopener noreferrer" class="text-brand-600 underline">한국산업인력공단 Q-Net 자격별 통계</a> 기준 연도별 최종 합격자 수가 적은 편에 속하는 전문 종목으로, <strong>자격 취득 시 궤도·선형 및 철도 민자사업 분야에서 기술인 PQ 평가 및 전문성</strong>에서 강점을 발휘합니다 (최신 연도별 합격 인원은 Q-Net 공식 통계 확인 필요).',
        '국가철도공단, 한국공항공사 등 공공 발주처와의 협업 경험이 쌓여 향후 커리어 선택지가 매우 넓어집니다.'
      ]
    },

    /* ---------------- 구조 및 터널 ---------------- */
    {
      id: 'bridge_struct',
      cat: 'structure', icon: '🌉',
      name: '구조부 (교량)',
      tagline: '숫자 하나가 안전율을 바꾸는 역학의 꽃',
      summary: '교량 상부·하부 구조를 해석하고 단면과 철근을 결정합니다. 학부 역학 과목이 실무에 가장 직접적으로 연결되는 부서이며, 정밀한 수치해석 모델링과 계산서 작성을 담당합니다.',
      jobs: [
        '교량 형식 비교(PSC, 강교, 사장교, 라멘 등) 및 경간 계획',
        '구조 해석 모델링과 부재 단면·철근 상세 배근 결정',
        '내진 성능 검토 및 받침·신축이음 상세 설계',
        '구조 계산서 작성과 발주처 기술 심의 대응'
      ],
      programs: ['MIDAS Civil (업계 표준)', 'SAP2000', 'RM Bridge', 'AutoCAD', 'Excel VBA'],
      keywords: ['수학적 계산을 즐기는 분', '디테일과 오타를 끝까지 잡는 집념', '독립적인 기술 장인 성향', '컴퓨터 모델링을 깊이 파고드는 분'],
      courses: ['구조역학', '철근콘크리트공학(RC)', '강구조공학', '재료역학', '구조동역학'],
      task: '단순보 손계산(SFD/BMD/처짐)과 MIDAS 해석 결과 비교 실습',
      ratings: { night: 5, pe: 5, trip: 2 },
      note: '토목구조기술사는 구조 엔지니어링 분야 최고 수준의 전문 자격이며, 오피스 실내 계산 업무 위주로 출장이 가장 적은 편입니다.',
      tips: [
        '토목공학계의 대표적인 <strong>"고숙련 기술직"</strong> 부서로 꼽히며, \'토목구조기술사\' 취득 시 임원 승진 및 전문 이직 시장에서 기술적 희소성과 높은 처우 경쟁력을 갖춥니다. <span class="text-ink-500 font-normal">(출처: 한국엔지니어링협회 노임단가 및 이직 동향 분석)</span>',
        '외근이나 현장 출장이 비교적 적고 컴퓨터 수치해석 및 계산서 작성 위주로 진행되므로 <strong>실내 연구형 근무</strong>를 선호하는 분께 적합합니다. <span class="text-ink-500 font-normal">(출처: 부서별 업무 특성 조사)</span>',
        '학부 시절 재료/구조역학 학점과 이해도가 실무 면접에서 비중 있게 검토되며, 졸업설계 구조계산서를 포트폴리오로 정리해두면 강력한 강점이 됩니다. <span class="text-ink-500 font-normal">[작성자 실무 참고 의견 (공식 채용 평가 기준 및 실무 면접 경향 종합)]</span>'
      ]
    },
    {
      id: 'tunnel_underground',
      cat: 'structure', icon: '🕳️',
      name: '터널 및 지하구조부',
      tagline: '보이지 않는 땅속을 뚫고 지지하는 개척자',
      summary: '산악 터널과 도심 대심도 지하철의 굴착 공법과 지보 패턴을 결정합니다. 구조 계산과 지반 수치해석을 함께 다뤄 구조·토질의 융합 성격을 가지며 안전성과 직결됩니다.',
      jobs: [
        '터널 노선 및 굴착 공법(NATM / TBM) 선정',
        '지보 패턴(숏크리트, 록볼트, 강지보재) 설계',
        '연속체/불연속체 수치해석 기반 지반 안정성 평가',
        '터널 갱구부 설계, 방배수 및 환기/방재 설비 계획'
      ],
      programs: ['MIDAS GTS NX', 'PLAXIS 2D/3D', 'FLAC', 'UDEC', 'AutoCAD'],
      keywords: ['불확실한 조건에서 최적해를 찾는 분', '수치해석 시뮬레이션을 즐기는 분', '지반과 구조를 둘 다 다루고 싶은 분'],
      courses: ['터널공학', '암반공학', '토질역학', '구조역학'],
      task: '수치해석(FEM) 기반 터널 막장 안정성 및 지보 패턴 검토',
      ratings: { night: 4, pe: 5, trip: 3 },
      note: 'GTX 및 도심 지하화로 수요가 지속 증가 중이며, 구조와 지반을 모두 이해하는 대체 불가능한 인재로 성장합니다.',
      tips: [
        '구조와 지반 두 영역의 지식을 모두 요구하기 때문에 <strong>진입 장벽이 있지만 그만큼 희소성이 높습니다</strong>.',
        'TBM(터널보링머신) 등 기계화 굴착 공법이 글로벌 표준이 되면서 <strong>해외 프로젝트 진출 기회</strong>가 많습니다.',
        '터널 현장 답사 및 막장 관찰 등으로 현장과 오피스의 균형이 잘 잡혀 있는 편입니다.'
      ]
    },

    /* ---------------- 토질 및 지반 ---------------- */
    {
      id: 'geotech_soil',
      cat: 'geotech', icon: '⛰️',
      name: '지반부 (토질·기초)',
      tagline: '불확실한 대지를 꿰뚫어 보는 지반의 수호자',
      summary: '시추 자료와 토질 시험 결과를 분석해 말뚝/직접기초 지지력, 연약지반 개량, 사면 안정성을 설계합니다. 보이지 않는 땅속의 불확실성을 공학적 판단으로 풀어냅니다.',
      jobs: [
        '지반조사 계획 수립 및 시추코어/토질시험 결과 분석',
        '말뚝/직접기초 형식 선정과 지지력·침하량 검토',
        '연약지반 개량 공법(PVD, DCM 등) 및 압밀 침하 예측',
        '비탈면 사면 안정 해석과 쏘일네일링·옹벽 보강 설계'
      ],
      programs: ['GeoStudio (SLOPE/W, SEEP/W)', 'PLAXIS', 'Settle3', 'MIDAS GTS NX'],
      keywords: ['자연 재료의 불확실성을 다루는 유연성', '시추코어와 현장 흙을 보는 게 좋은 분', '경험 데이터로 논리적 설득을 잘하는 분'],
      courses: ['토질역학', '기초공학', '암반공학', '지반조사및시험'],
      task: '시추 주상도 분석 기반 말뚝기초 지지력 및 연약지반 침하량 산정 실습',
      ratings: { night: 3, pe: 5, trip: 4 },
      note: '토질및기초기술사는 구조기술사와 함께 지반 안전 및 인허가 분야에서 전문 희소성이 매우 높으며, 기술적 자문과 컨설팅 독립이 용이합니다.',
      tips: [
        '토목 구조물이 서 있는 땅(지반)은 늘 불확실성이 크기 때문에 항상 현업의 <strong>문제 해결사 역할</strong>을 합니다.',
        '시추 현장 확인 및 사면 현장 조사를 위해 <strong>적당한 현장 출장</strong>이 수반되므로 야외 활동을 선호하는 분께 좋습니다.',
        '토질및기초기술사는 높은 전문 희소성으로 인해 정년 이후에도 기술 심의 및 지하안전 자문 활동이 가장 활발한 분야 중 하나입니다.'
      ]
    },
    {
      id: 'geotech_underground_safety',
      cat: 'geotech', icon: '🧱',
      name: '가시설 · 지하안전평가부',
      tagline: '도심 굴착 붕괴를 막는 실무 밀착형 분야',
      summary: '도심지 건축·토목 공사 시 흙막이 가시설 구조와 차수 공법을 설계하고, 주변 지반 침하 위험도를 예측하는 지하안전평가를 전담합니다.',
      jobs: [
        '흙막이 벽체(H-Pile, CIP, 슬러리월) 및 지지보강재(Strut, 앵커) 설계',
        '도심 굴착 단계별 배면 침하 및 인접 구조물 영향성 해석',
        '지하안전평가서(지반침하 위험도) 작성 및 인허가 협의',
        '시공 중 지하수위 변동 및 계측 관리 기준 수립'
      ],
      programs: ['SUNEX', 'MIDAS GeoX', 'PLAXIS', 'AutoCAD'],
      keywords: ['빠른 피드백과 실무 적용을 선호하는 분', '시공사 현장과 긴밀히 소통하는 게 좋은 분', '실무형 지반 전문성을 빨리 쌓고 싶은 분'],
      courses: ['토질역학', '기초공학', '토목시공학', '구조역학'],
      task: '도심 흙막이 가시설(H-Pile+토류판/Strut) 안정성 및 배면 침하 검토',
      ratings: { night: 3, pe: 4, trip: 4 },
      note: '과업 회전이 빠르고 도심지 지하안전평가 의무화로 일감이 매우 안정적이며, 시공사와의 네트워크가 넓어집니다.',
      tips: [
        '지하안전관리에 관한 특별법 시행 이후 <strong>지하안전평가 보고서 수요가 급증</strong>하여 일감이 매우 안정적입니다.',
        '프로젝트 호흡이 비교적 짧아 신입 시절에 다양한 현장 케이스를 빠르게 경험하며 실무 감각을 익힐 수 있습니다.',
        '시공사 현장소장 및 공무팀과의 소통이 잦아 현장 감각을 유지하기 좋습니다.'
      ]
    },

    /* ---------------- 수자원 & 상하수도 ---------------- */
    {
      id: 'water_river',
      cat: 'water', icon: '💧',
      name: '수자원부 (하천·댐·방재)',
      tagline: '기후위기 시대, 극한 홍수와 가뭄을 막는 생명선',
      summary: '강우-유출 수문 모형을 통해 홍수량을 산정하고, 하천 정비 기본계획과 댐·도심 침수 방지 지하방수로를 설계합니다. 자연현상을 수치 모델링하는 부서입니다.',
      jobs: [
        '확률강우량·홍수량 산정 및 유역 유출 수문 해석 (지역별 강우 특성과 설계빈도 반영)',
        '하천 1D/2D 흐름 해석 및 제방·호안 안정성 검토',
        '하천기본계획 수립, 댐·저수지, 도심 대심도 방수로 및 1·2종 지하차도 침수위험 검토(2026.10.02 도로배수 기준 개정)',
        '기후변화 대응 풍수해 저감 종합계획 수립'
      ],
      programs: ['HEC-RAS (1D/2D)', 'HEC-HMS', 'SWMM', 'ArcGIS / QGIS', 'iRIC'],
      keywords: ['자연현상을 수식과 데이터로 해석하는 흥미', '데이터·통계 분석 및 공간 GIS 선호', '국가 방재와 환경 공공성에 기여하고 싶은 분'],
      courses: ['수리학', '수문학', '하천공학', '유체역학'],
      task: 'HEC-RAS 1차원 부등류 해석을 활용한 하천 계획홍수위 산정 및 제방고 결정',
      ratings: { night: 3, pe: 4, trip: 3 },
      note: '타 부서 대비 상대적으로 규칙적인 근무와 워라밸을 갖추고 있으며, 환경부/수자원공사 발주 사업이 주를 이룹니다.',
      tips: [
        '설계사 내에서 <strong>상대적으로 야근이 적고 업무 강도가 규칙적인 편</strong>이라 워라밸을 중시하는 분들에게 인기가 높습니다.',
        '최근 기후변화로 인한 극한호우로 국가적 치수·방재 예산이 급증하여 <strong>향후 사업 전망이 매우 유망</strong>합니다.',
        '수자원공사(K-water), 환경부 등 공공 발주처와의 협업이 잦아 공기업 이직에도 유리합니다.'
      ]
    },
    {
      id: 'water_supply',
      cat: 'water', icon: '🚰',
      name: '상하수도 · 환경설비부',
      tagline: '도시의 거대한 혈관과 깨끗한 물 순환 시스템',
      summary: '상수도 송배수 관망과 하수 처리시설, 정수장을 설계합니다. 토목 구조뿐 아니라 수처리 공정, 배관망 수리 계산, 기계·환경 설비를 융합하여 다룹니다.',
      jobs: [
        '상수도 배급수 관망 수리해석 및 블록화 시스템 계획',
        '우·오수 관로 및 도심 빗물펌프장·저류조 설계',
        '정수장 현대화 및 하수처리장 지하화 공정 설계',
        '스마트 관망 관리(SWM) 및 노후관로 정비사업'
      ],
      programs: ['WaterGEMS / WaterCAD', 'EPANET', 'SWMM', 'AutoCAD'],
      keywords: ['네트워크 흐름 시스템을 설계하는 흥미', '기계·환경 등 다양한 분야 협업이 편한 분', '생활에 직결되는 인프라를 만들고 싶은 분'],
      courses: ['상하수도공학', '수리학', '수질환경공학', '위생공학'],
      task: 'EPANET을 활용한 상수관망 수압 및 노후관 교체 유량 시뮬레이션 실습',
      ratings: { night: 3, pe: 4, trip: 3 },
      note: '지자체 노후 관로 정비 및 환경 인프라 유지관리 사업의 특성상 경기 변동기에도 비교적 안정적인 발주 기반을 가집니다.',
      tips: [
        '지자체 노후 관로 정비 및 환경부 국고보조 기반의 지속적인 발주 수요로 일반 개발 사업 대비 경기 변동 리스크가 완화되는 특성이 있으며, 부서 규모와 사업 포트폴리오가 안정적으로 형성되어 있습니다.',
        '지자체 국고보조사업 및 인프라 유지관리 기반으로 <strong>건설 경기 변동기에도 수주 안정성이 상대적으로 높은 편</strong>이나, 성과품 납품 및 발주처 협의 집중 시기에는 업무 편차가 발생할 수 있습니다.',
        '상하수도기술사 취득 시 엔지니어링사 및 공공기관 자문위원으로 60~70대까지 롱런할 수 있습니다.'
      ]
    }
  ];

  const RATING_META = [
    { key: 'night', label: '야근 강도',    icon: '🌙' },
    { key: 'pe',    label: '기술사 메리트', icon: '📜' },
    { key: 'trip',  label: '출장 빈도',    icon: '🚗' }
  ];

  /* ------------------------------------------------------------------
   * 2. 렌더링 유틸 : 5분할 캡슐 게이지 바
   * ------------------------------------------------------------------ */
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) =>
    ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  const RATING_CONDITIONS = {
    night: {
      1: '통상 정시퇴근 위주',
      2: '대부분 정시퇴근, 비상시 제한적',
      3: '성과품 납품 직전 집중 야근',
      4: '마감 시즌 및 심의 야근 빈번',
      5: '납품/심의/준공 직전 고강도 야근'
    },
    pe: {
      1: '실무 역량 우선',
      2: '진급 및 가점 보조',
      3: '승진 가점 및 실무 경쟁력',
      4: '책임기술인 선임 및 부서 관리자 우대',
      5: '설계 책임기술인 수행 및 사업수행능력평가(PQ) 참여 시 핵심 우대 (건기법 제48조 설계도서 서명·날인 등)'
    },
    trip: {
      1: '사무실 내업 중심',
      2: '가끔 사전답사 및 회의 출장',
      3: '인허가 협의 및 외관조사 출장',
      4: '현장 시추·측량·합동점검 빈번',
      5: '전국 현장 상주/출장 비중 큼'
    }
  };

  /** 5분할 캡슐 세그먼트 바 생성 (조건 중심 설명 문장 수록) */
  function gaugeHTML(value, label, icon, key) {
    const segs = Array.from({ length: 5 }, (_, i) =>
      `<span class="h-1.5 flex-1 rounded-full ${i < value ? 'bg-brand-500' : 'bg-ink-100'}"></span>`
    ).join('');
    const condition = (key && RATING_CONDITIONS[key] && RATING_CONDITIONS[key][value]) ? RATING_CONDITIONS[key][value] : '';
    return `
      <div>
        <div class="flex items-center justify-between">
          <span class="text-[12px] font-semibold text-ink-500">${icon} ${esc(label)}</span>
          <span class="text-[12px] font-extrabold tabular-nums text-ink-900">${value}<span class="font-bold text-ink-300">/5</span></span>
        </div>
        <div class="mt-1.5 flex gap-1" role="img" aria-label="${esc(label)} 5점 중 ${value}점">${segs}</div>
        ${condition ? `<div class="mt-1 text-[11px] text-ink-600 font-medium">${esc(condition)}</div>` : ''}
      </div>`;
  }

  function cardHTML(d) {
    const catLabel = (CATEGORIES.find((c) => c.id === d.cat) || {}).label || '';

    const courses = d.courses.slice(0, 3).map((c) =>
      `<span class="rounded-lg bg-brand-50 px-2.5 py-1 text-xs font-semibold text-brand-700 border border-brand-100">${esc(c)}</span>`
    ).join('');

    return `
      <article id="dept-card-${d.id}" class="dept-card group flex flex-col justify-between overflow-hidden rounded-2xl sm:rounded-3xl border border-ink-100 bg-white shadow-soft hover:-translate-y-1 hover:border-brand-300 hover:shadow-lift transition-all duration-200" data-cat="${d.cat}">
        <div class="p-5 sm:p-6 flex-1 flex flex-col justify-between">
          <div>
            <!-- 헤더 영역 (아이콘 + 부서명 + 카테고리 태그) -->
            <div class="flex items-start justify-between gap-3 mb-3">
              <span class="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-brand-50/80 text-2xl shadow-xs border border-brand-100 transition group-hover:scale-105">${d.icon}</span>
              <span class="rounded-full bg-ink-50 px-2.5 py-1 text-xs font-bold text-ink-600 border border-ink-200/80">${esc(catLabel)}</span>
            </div>
            
            <h3 class="text-lg sm:text-[19px] font-bold tracking-tight text-ink-900">${esc(d.name)}</h3>
            <p class="mt-1 text-xs sm:text-[13px] font-semibold text-brand-600">${esc(d.tagline)}</p>
            
            <!-- 하는 일 요약 (16px 고대비 규격) -->
            <div class="mt-3.5 p-3.5 rounded-xl bg-ink-50/70 border border-ink-100">
              <span class="text-xs font-extrabold text-ink-800 block mb-1">📌 하는 일 요약</span>
              <p class="text-base leading-[1.75] text-ink-700">${esc(d.summary)}</p>
            </div>

            <!-- 관련 핵심 공부 -->
            <div class="mt-3.5">
              <span class="text-xs font-extrabold text-ink-800 block mb-1.5">📚 관련 핵심 전공</span>
              <div class="flex flex-wrap gap-1.5">${courses}</div>
            </div>

            <!-- 추천 탐색 과제 -->
            <div class="mt-3.5">
              <span class="text-xs font-extrabold text-emerald-800 flex items-center gap-1 mb-1">
                <i class="fa-solid fa-compass-drafting text-[11px] text-emerald-600"></i>
                <span>추천 탐색 과제</span>
              </span>
              <p class="text-xs sm:text-[13px] font-semibold text-emerald-950 bg-emerald-50/70 p-2.5 rounded-xl border border-emerald-200/80 break-keep leading-snug">
                ${esc(d.task || '기초 역학 손계산 및 설계기준(KDS) 예제 검토')}
              </p>
            </div>
          </div>

          <!-- 상세 직무 보기 버튼 (모달 오픈) -->
          <div class="mt-5 pt-3.5 border-t border-ink-100">
            <a href="#/careers/${d.id}" onclick="saveExplorerState('${d.id}')" class="w-full py-2.5 sm:py-3 rounded-xl bg-ink-900 hover:bg-brand-600 text-white text-xs sm:text-sm font-bold shadow-soft transition-all duration-200 flex items-center justify-center gap-1.5 hover:-translate-y-0.5 cursor-pointer">
              <span>${esc(d.name)} 직무 가이드 보기</span>
              <i class="fa-solid fa-arrow-right text-[10px] opacity-75"></i>
            </a>
          </div>
        </div>
      </article>`;
  }

  /* ------------------------------------------------------------------
   * 3. 탭 & 필터 렌더링
   * ------------------------------------------------------------------ */
  const tabsEl  = document.getElementById('tabs');
  const gridEl  = document.getElementById('deptGrid');
  const countEl = document.getElementById('resultCount');

  const ACTIVE_CLS   = 'bg-ink-900 text-white shadow-soft';
  const INACTIVE_CLS = 'bg-white text-ink-500 border border-ink-100 hover:border-brand-300 hover:text-brand-600';

  tabsEl.innerHTML = CATEGORIES.map((c) => {
    const count = c.id === 'all' ? DEPARTMENTS.length : DEPARTMENTS.filter((d) => d.cat === c.id).length;
    return `
      <button type="button" role="tab" data-cat="${c.id}" aria-selected="${c.id === 'all'}"
        class="tab-btn flex shrink-0 items-center gap-1.5 sm:gap-2 rounded-full px-3 sm:px-4 py-2 sm:py-2.5 text-[12.5px] sm:text-[13.5px] font-bold transition duration-200 ${c.id === 'all' ? ACTIVE_CLS : INACTIVE_CLS}">
        <span>${c.icon}</span><span>${c.label}</span>
        <span class="rounded-full px-2 py-0.5 text-xs font-bold ${c.id === 'all' ? 'bg-white/20' : 'bg-ink-100 text-ink-800'}">${count}</span>
      </button>`;
  }).join('');

  gridEl.innerHTML = DEPARTMENTS.map(cardHTML).join('');

  const cards = Array.from(gridEl.querySelectorAll('.dept-card'));
  const tabBtns = Array.from(tabsEl.querySelectorAll('.tab-btn'));

  function applyFilter(cat) {
    tabBtns.forEach((btn) => {
      const on = btn.dataset.cat === cat;
      btn.setAttribute('aria-selected', String(on));
      btn.className = 'tab-btn flex shrink-0 items-center gap-2 rounded-full px-4 py-2.5 text-[13.5px] font-bold transition duration-200 ' + (on ? ACTIVE_CLS : INACTIVE_CLS);
      const badge = btn.querySelector('span:last-child');
      if (badge) badge.className = 'rounded-full px-2 py-0.5 text-xs font-bold ' + (on ? 'bg-white/20' : 'bg-ink-100 text-ink-800');
    });

    let shown = 0;
    cards.forEach((card) => {
      const match = cat === 'all' || card.dataset.cat === cat;
      if (match) {
        shown++;
        card.classList.remove('is-hidden');
        card.classList.add('is-entering');
      } else {
        card.classList.add('is-hidden');
      }
    });

    requestAnimationFrame(() => requestAnimationFrame(() => {
      cards.forEach((c) => c.classList.remove('is-entering'));
    }));

    const label = (CATEGORIES.find((c) => c.id === cat) || {}).label || '';
    countEl.textContent = cat === 'all'
      ? `전체 ${shown}개 세부 부서를 보고 있습니다`
      : `${label} · ${shown}개 부서`;
  }

  tabsEl.addEventListener('click', (e) => {
    const btn = e.target.closest('.tab-btn');
    if (btn) applyFilter(btn.dataset.cat);
  });

  tabsEl.addEventListener('keydown', (e) => {
    if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
    const idx = tabBtns.findIndex((b) => b.getAttribute('aria-selected') === 'true');
    const next = (idx + (e.key === 'ArrowRight' ? 1 : -1) + tabBtns.length) % tabBtns.length;
    tabBtns[next].focus();
    applyFilter(tabBtns[next].dataset.cat);
  });

  applyFilter('all');

  /* ------------------------------------------------------------------
   * 4. 스크롤 등장 애니메이션 (reveal)
   * ------------------------------------------------------------------ */
  const reveals = document.querySelectorAll('.reveal');
  if ('IntersectionObserver' in window) {
    const io = new IntersectionObserver((entries) => {
      entries.forEach((entry, i) => {
        if (!entry.isIntersecting) return;
        const el = entry.target;
        setTimeout(() => el.classList.add('is-in'), (i % 3) * 80);
        io.unobserve(el);
      });
    }, { threshold: 0.1, rootMargin: '0px 0px -50px 0px' });
    reveals.forEach((el) => io.observe(el));
  } else {
    reveals.forEach((el) => el.classList.add('is-in'));
  }

  /* ------------------------------------------------------------------
   * 5. 모바일 네비게이션
   * ------------------------------------------------------------------ */
  window.toggleMobileNav = function(open) {
    const navToggle = document.getElementById('navToggle');
    const mobileNav = document.getElementById('mobileNav');
    if (!mobileNav || !navToggle) return;
    const shouldOpen = (open !== undefined) ? !!open : mobileNav.classList.contains('hidden');
    if (shouldOpen) {
      mobileNav.classList.remove('hidden');
      navToggle.setAttribute('aria-expanded', 'true');
    } else {
      mobileNav.classList.add('hidden');
      navToggle.setAttribute('aria-expanded', 'false');
    }
  };
  const navToggle = document.getElementById('navToggle');
  const mobileNav = document.getElementById('mobileNav');
  navToggle.addEventListener('click', () => {
    const open = mobileNav.classList.toggle('hidden') === false;
    navToggle.setAttribute('aria-expanded', String(open));
  });
  mobileNav.addEventListener('click', (e) => {
    if ((e.target.tagName === 'A' || e.target.tagName === 'BUTTON') && !e.target.closest('.cn-fs-row')) {
      mobileNav.classList.add('hidden');
      navToggle.setAttribute('aria-expanded', 'false');
    }
  });

  /* ------------------------------------------------------------------
   * 6. 전역 모달 및 기능 함수 등록
   * ------------------------------------------------------------------ */
  window.toggleComparisonTable = function() {
    const tableWrapper = document.getElementById('comparison-table-wrapper');
    const chevron = document.getElementById('table-chevron');
    const btnEl = document.getElementById('table-toggle-btn');
    const toggleBtn = btnEl ? btnEl.querySelector('span') : null;
    if (!tableWrapper) return;
    if (tableWrapper.classList.contains('hidden')) {
      tableWrapper.classList.remove('hidden');
      if (chevron) chevron.classList.add('rotate-180');
      if (toggleBtn) toggleBtn.innerText = '상세 접기';
      if (btnEl && typeof btnEl.setAttribute === 'function') btnEl.setAttribute('aria-expanded', 'true');
    } else {
      tableWrapper.classList.add('hidden');
      if (chevron) chevron.classList.remove('rotate-180');
      if (toggleBtn) toggleBtn.innerText = '상세 펼치기';
      if (btnEl && typeof btnEl.setAttribute === 'function') btnEl.setAttribute('aria-expanded', 'false');
    }
  };

  
  window.toggleFAQ = function(btn) {
    const item = btn.closest('.faq-item');
    const ans = item ? item.querySelector('.faq-answer') : null;
    const icon = btn.querySelector('.fa-chevron-down');
    if (!ans) return;
    if (ans.classList.contains('hidden')) {
      ans.classList.remove('hidden');
      if (typeof btn.setAttribute === 'function') btn.setAttribute('aria-expanded', 'true');
      if (icon) icon.style.transform = 'rotate(180deg)';
    } else {
      ans.classList.add('hidden');
      if (typeof btn.setAttribute === 'function') btn.setAttribute('aria-expanded', 'false');
      if (icon) icon.style.transform = 'none';
    }
  };

  window.toggleQA = function(btn) {
    const answer = btn.nextElementSibling;
    const icon = btn.querySelector('i');
    if (!answer) return;
    if (answer.classList.contains('hidden')) {
      answer.classList.remove('hidden');
      if (typeof btn.setAttribute === 'function') btn.setAttribute('aria-expanded', 'true');
      if (icon) icon.classList.add('rotate-180');
    } else {
      answer.classList.add('hidden');
      if (typeof btn.setAttribute === 'function') btn.setAttribute('aria-expanded', 'false');
      if (icon) icon.classList.remove('rotate-180');
    }
  };

  window.filterQA = function(category) {
    const buttons = document.querySelectorAll('.qa-filter-btn');
    buttons.forEach(btn => {
      if (btn.getAttribute('data-qacat') === category) {
        btn.className = 'qa-filter-btn active px-4 py-2 rounded-xl text-xs sm:text-sm font-bold bg-ink-900 text-white shadow-soft';
      } else {
        btn.className = 'qa-filter-btn px-4 py-2 rounded-xl text-xs sm:text-sm font-semibold bg-white hover:bg-ink-50 text-ink-500 border border-ink-100';
      }
    });

    const items = document.querySelectorAll('.qa-item');
    items.forEach(item => {
      const cat = item.getAttribute('data-category');
      if (category === 'all' || cat === category) {
        item.classList.remove('hide');
      } else {
        item.classList.add('hide');
      }
    });
  };

  
  // =========================================================================
  // 클립보드 복사 엔진 (스펙 진단 & 12문항 퀴즈 결과 1초 공유)
  // =========================================================================
  // =========================================================================
  // [v10.6 Single Source of Truth] RECRUIT_RULES (기관·연도·회차·직무별 공고 기준 데이터 — 2026.11.05 기준)
  // =========================================================================
  const RECRUIT_RULES = {
    // [v13.7] 코레일: 2027 상반기 서류전형 변경 사전예고(2026.09.15) + 2026 상반기 공고·참고자료 기준. 배점·일정은 2027 공고에서 최종 확정
    korail: {
      id: 'korail',
      noticeId: 'korail:2027_h1_prenotice_27302',
      name: '한국철도공사(코레일)',
      year: '2027',
      round: '상반기 (2월 공고 예정 · 서류전형 변경 사전예고)',
      series: '토목 일반 (공개경쟁)',
      track: 'public',
      isPastReference: false,
      applicationStatus: 'upcoming_2027',
      applicationStatusBadge: '🔵 2027 상반기 공고 예정 (2월 계획 · 서류전형 변경 사전예고)',
      noticeStatusLabel: '2027년 상반기 신입 공고 예정 (2월 계획) · 이번 채용부터 서류전형이 어학+자격증 점수로 10배수 이내 선발하는 방식으로 바뀜 (사전예고 2026.09.15)',
      cutoffDate: '2027 상반기 공고 확인',
      cutoffInfo: '자격·어학 인정 기준일은 2027년 상반기 공고에서 정해집니다. 어학 성적은 취득일로부터 2년 안의 것만 인정된다고 예고됐습니다.',
      screeningType: 'ranked_multiplier',
      screeningLabel: '서류 10배수 이내 선발 (토목: 어학 40점 + 자격증 60점 = 100점, 고득점자 순)',
      mandatoryLang: { maxScore: 40, label: '어학 40점 배점 (TOEIC 850점 이상 만점, 그 아래는 점수 ÷ 850 × 40)' },
      quotaInfo: '2027 상반기 신입 1,600명 계획 (전 직렬 합계 · 토목 인원은 공고에서 확인)',
      source: { name: '한국철도공사 「2027년 상반기 채용방식 변경 사전예고」 (채용공고 게시판, 2026.09.16 게시)', url: 'https://info.korail.com/info/selectBbsNttView.do?key=733&bbsNo=198&nttNo=27302&searchCtgry=&searchCnd=all&searchKrwd=&integrDeptCode=&pageIndex=1', verifiedDate: '2026.12.27' }
    },
    ex_corp: {
      id: 'ex_corp',
      noticeId: 'ex_corp:2026_h2_394067',
      name: '한국도로공사',
      year: '2026',
      round: '하반기 (2026.09.22 접수 마감)',
      series: '5급 토목 (일반 16명 · 교통 8명)',
      track: 'public',
      isPastReference: true,
      applicationStatus: 'closed',
      applicationStatusBadge: '🔴 해당 회차 접수 마감 (2026.09.22 마감 · 하반기 공고)',
      noticeStatusLabel: '2026년 하반기 신입(5급) 공고 · 9월 22일 접수 마감 (토목 일반 16명·교통 8명 모집)',
      cutoffDate: '2026.09.22',
      cutoffInfo: '자격·어학 인정 기준: 2026년 하반기 입사지원서 접수 마감일(2026.09.22) 기준 최종 합격(취득) 자격증 및 유효 어학성적(TOEIC 700·TEPS 264·TOEIC Speaking IM2·영어 OPIc IM1 중 1개 이상)에 한함 (※ 2026 정기 3회 토목기사 최종발표[12.18 09시]는 마감일 이후이므로 차기 공채부터 인정)',
      screeningType: 'eligibility',
      screeningLabel: '서류 적격자 전원 필기 응시 (적부 심사 · 배수 선발 없음)',
      mandatoryLicenses: ['civil_eng'],
      recognizedCivilEngineers: ['civil_eng'],
      mandatoryLang: {
        type: 'toeic_or_speaking',
        minScore: 700,
        teps: 264,
        toeicSpeaking: 'IM2',
        opic: 'IM1',
        label: 'TOEIC 700 · TEPS 264 · TOEIC Speaking IM2 · 영어 OPIc IM1 중 1개 이상 (일반전형 지원 필수)'
      },
      quotaInfo: '토목(일반) 16명 · 토목(교통) 8명',
      bonuses: {
        stage: '필기전형 부가가점 운영 (서류전형은 적부 심사)',
        detail: '자격별 적용 전형·배점은 하반기 공고 붙임 부가가점 기준표 확인'
      },
      source: { name: '한국도로공사 2026년 하반기 신입사원(5급) 채용공고 및 붙임 (2026.09.22 접수 마감)', url: 'https://www.korea.kr/archive/recruitInfoView.do?dataId=394067', verifiedDate: '2026.11.05' }
    },
    lh_corp: {
      id: 'lh_corp',
      noticeId: 'lh_corp:2026_h2_734050',
      name: 'LH 한국토지주택공사',
      year: '2026',
      round: '하반기 5급 (접수 마감)',
      series: '도시조성·토목 (전국 22명 · 수도권 22명)',
      track: 'public',
      isPastReference: true,
      applicationStatus: 'closed',
      applicationStatusBadge: '🔴 해당 회차 접수 마감 (2026.09.29 17시 마감 · 공고상 최종발표 12.17)',
      noticeStatusLabel: '접수 마감 (접수 마감: 2026.09.29 17시 / 자격·어학 인정 기준: 2026.09.28까지 / 최종합격 발표: 공고상 2026.12.17)',
      applicationDeadline: '2026.09.29 17:00',
      cutoffDate: '2026.09.28',
      finalAnnouncementDate: '2026.12.17',
      quotaInfo: '토목 전국 22명 · 수도권 22명 (합계 44명)',
      cutoffInfo: '접수 마감(2026.09.29 17시)과 자격·어학 인정 기준(2026.09.28까지) 분리: 자격증은 인정기준일(2026.09.28)까지 최종 합격 발표된 자격에 한함 / 어학은 2026.09.28까지 발표되고 최종합격자 발표일(공고상 2026.12.17)까지 유효하거나 사전등록되어 확인 가능한 성적 (※ 2026 정기 3회 토목기사 최종발표[12.18 09시]는 인정일 이후)',
      screeningType: 'ranked_multiplier',
      screeningLabel: '서류 30배수 선발 (어학 70점[565점은 환산 기준, 미제출 시 기본 28점 부여] + 자격증 30점 = 100점 만점 · ※ 인정 기술사는 별도 우대조건 공고 12·18·19쪽 확인)',
      recognizedCivilEngineers: ['civil_eng', 'const_safety', 'eng_con', 'eng_mat', 'eng_sur', 'eng_rail', 'eng_ocean', 'eng_cadastre', 'eng_geol'],
      specialPeNotice: '기술사 자격은 일반 기사(서류 30배수 정량평가)와 달리 공고문 12·18·19쪽의 인정 기술사 종목 해당 여부 및 별도 우대조건(서류전형 면제·필기/면접 가점 조건) 원문 확인 필수',
      unrecognizedLicenses: ['ind_safety'],
      mandatoryLang: { minScore: 565, baseScore: 28, maxScore: 70, label: '서류 평가항목 70점 배점 (어학 565점은 서류 배점의 환산 기준이며, 미제출·565점 미만 시에도 기본 28점 부여되어 지원 가능)' },
      bonuses: {
        history: '한능검 2급 이상 만점 배점 부여 (1급과 동일 배점 · 2026.09.28까지 발표분)',
        comhwal: '컴활 1급 및 2급 모두 IT 가점/배점 인정 (2026.09.28까지 최종합격분)'
      },
      internDuration: '약 4개월 (채용형 인턴 근무 후 정규직 전환 평가)',
      source: { name: '한국토지주택공사 2026년 하반기 5급 신입사원 채용공고문 (list_no=734050, 9.29 17시 접수마감 · 9.28 인정기준)', url: 'https://www.lh.or.kr/boardDownload.es?bid=0053&list_no=734050&seq=1', boardUrl: 'https://www.lh.or.kr/board.es?act=view&bid=0053&list_no=734050&mid=a10602060000', verifiedDate: '2026.11.05' }
    },
    nat_9: {
      id: 'nat_9',
      noticeId: 'nat_9:2027_mpm_4360',
      name: '국가직 9급 (일반토목)',
      year: '2027',
      round: '2027년도 국가공무원 9급 공채 (필기 2027.03.27)',
      series: '시설직렬(일반토목 9급)',
      track: 'civil_service',
      civilSub: 'nat_9',
      applicationStatus: 'upcoming_2027',
      applicationStatusBadge: '🔵 2027 시험일정 공개 (원서접수 1.25~1.29 · 필기 3.27)',
      noticeStatusLabel: '2027년 국가직 9급 시험일정 공개 (원서접수 2027.01.25 09시~01.29 18시 · 필기 2027.03.27 · 필기 합격 4.30 · 면접 5.27~6.1 · 최종 합격 6.16 · 한능검 3급+ 2027.03.26까지 발표분 인정 · 세부 공고 2027.01 초 예정)',
      cutoffDate: '2027.03.26',
      cutoffInfo: '2027년 국가직 9급(필기 2027.03.27): 한국사는 한능검 심화 3급 이상(필기 전일인 2027.03.26까지 발표된 성적 인정 — 제82회 심화 2027.02.13[정기접수 1.12~1.19]) 필수 대체 / 기사·산업기사 5% 가산점은 필기 전일까지 취득·등록',
      screeningType: 'no_paper_screening',
      screeningLabel: '서류전형 없음 (한능검 3급+ 기준 충족 및 원서접수자 전원 필기시험 응시)',
      prerequisites: {
        history: '한국사능력검정시험 심화 3급 이상 (2027.03.26까지 발표된 성적 인정 · 지원 필수 대체)'
      },
      statutoryBonuses: {
        engineer: { rate: 5, label: '토목기사 및 관련 기사 5% (필기 가점)' },
        industrial: { rate: 5, label: '토목산업기사 및 관련 산업기사 5% (필기 가점)' }
      },
      examInfo: {
        subjects: '필기 4과목(국어, 영어, 응용역학개론, 토목설계 · 각 25문항 총 100문항, 한국사는 한능검 심화 3급+ 대체) → 면접시험(최종합격 결정)',
        time: '110분 (4과목 각 25문항 총 100문항 개편 적용 · 필기시험일 2027.03.27)'
      },
      source: { name: '2027년도 국가공무원 공채 시험일정 발표 및 9급 개편안 (인사혁신처 2026.11.05 발표)', url: 'https://www.mpm.go.kr/mpm/comm/newsPress/newsPressRelease/?boardId=bbs_0000000000000029&cntId=4360&mode=view', reformUrl: 'https://www.mpm.go.kr/mpm/comm/policyPR/mpmFocus/?boardId=bbs_0000000000000127&cntId=191&mode=view', historyUrl: 'https://www.history.go.kr/board/boardDetail.do?itemId=000000066240&itemIndex=0&menuId=000000000944&totalCount=128', verifiedDate: '2026.12.16' }
    },
    seoul_9: {
      id: 'seoul_9',
      noticeId: 'seoul_9:2027_mois_9g',
      name: '서울특별시·지방직 9급 (일반토목)',
      year: '2027',
      round: '2027년도 지방공무원 9급 임용시험 (4과목 100문항 개편)',
      series: '시설직렬(일반토목 9급)',
      track: 'civil_service',
      civilSub: 'loc_9',
      applicationStatus: 'upcoming_2027',
      applicationStatusBadge: '🔵 2027 일정 공개 (원서접수 3.22~3.26 · 필기 6.19 전국 동시)',
      noticeStatusLabel: '2027년 지방직 9급 일정 공개 (원서접수 2027.03.22~03.26 · 필기 2027.06.19 전국 동시 시행, 1개 지자체만 접수 가능 · 한능검 심화 3급+ 대체 및 4과목 각 25문항 총 100문항·110분)',
      cutoffInfo: '2027년 지방직 9급 기준: 한국사는 한능검 심화 3급 이상으로 필수 대체(제82회 2027.02.13[접수 1.12~1.19] 활용) / 필기 전일까지 기사·산업기사(5%) 가산점 등록 / 지자체별 거주지 요건 확인(서울시 제한 없음)',
      screeningType: 'no_paper_screening',
      screeningLabel: '서류전형 없음 (한능검 3급+ 기준 충족 및 원서접수자 전원 필기시험 응시 후 면접시험 거쳐 최종합격 결정)',
      prerequisites: {
        history: '한국사능력검정시험 심화 3급 이상 (지원 필수 대체)'
      },
      statutoryBonuses: {
        engineer: { rate: 5, label: '토목기사 및 관련 기사 5% (필기 가점)' },
        industrial: { rate: 5, label: '토목산업기사 및 관련 산업기사 5% (필기 가점)' }
      },
      examInfo: {
        subjects: '필기 4과목(국어, 영어, 응용역학개론, 토목설계 · 각 25문항 총 100문항, 한국사는 한능검 심화 3급+ 대체) → 면접시험(지방공무원 임용령 제50조의3 최종합격 결정)',
        time: '110분 (국가·지방직 9급 공통 4과목 각 25문항, 총 100문항·110분 개편)'
      },
      source: { name: '2027년 9급 공무원 시험 개편안 · 2027년도 지방공무원 임용시험 일정 (지방자치단체 인터넷원서접수센터 2026.11.26 공고)', url: 'https://www.mpm.go.kr/mpm/comm/policyPR/mpmFocus/?boardId=bbs_0000000000000127&cntId=191&mode=view', localUrl: 'https://local.gosi.go.kr', verifiedDate: '2026.12.16' }
    },
    molit_7: {
      id: 'molit_7',
      noticeId: 'molit_7:2027_mpm_psat_1135',
      name: '국가직 7급 (일반토목)',
      year: '2027',
      round: '2027년도 국가공무원 7급 공채 (PSAT 기본 7.10 · 공채접수 7.12~16)',
      series: '시설직렬(일반토목 7급)',
      track: 'civil_service',
      civilSub: 'nat_7',
      applicationStatus: 'upcoming_2027',
      applicationStatusBadge: '🔵 2027 일정 공개 (PSAT 기본 7.10 · 공채접수 7.12~16 · 세부공고 1월 초)',
      noticeStatusLabel: '2027년 국가직 7급 일정 공개 (PSAT 기본 원서접수 5월 17~21일·시험 7월 10일과 공채 원서접수 7월 12~16일 별개 운영 · 일반토목 선발인원 등 세부사항은 2027년 1월 초 공고 예정)',
      cutoffDate: '2027.07.16',
      cutoffInfo: '2027년 국가직 7급 일반토목 기준: PSAT 기본(2027.07.10)과 공채 원서접수(2027.07.12~16)를 별개로 안내하며, 영어·한능검(2급+) 성적 인정 기준은 공채 접수 마감일인 2027년 7월 16일까지 발표된 성적으로 변경 / 2차시험 전일까지 기사(5%)·산업기사(3%) 가산점 등록',
      prerequisites: {
        lang: '영어 능력검정시험 (TOEIC 700+ 등 · 공채 접수 마감일인 2027.07.16까지 발표된 성적 인정)',
        history: '한국사능력검정시험 2급 이상 (공채 접수 마감일인 2027.07.16까지 발표된 성적 인정)'
      },
      statutoryBonuses: {
        engineer: { rate: 5, label: '토목기사 및 관련 기사 5% (2차 전문과목 필기 가점)' },
        industrial: { rate: 3, label: '산업기사 3% (2차 전문과목 필기 가점)' }
      },
      examInfo: {
        subjects: 'PSAT 기본(2027.07.10 시행) 및 공채 원서접수(2027.07.12~16) 별개 진행 → 2차 전문 4과목(물리학개론, 응용역학, 수리수문학, 토질역학 각 25문항) → 3차 면접',
        time: 'PSAT 기본(7.10) 별도 시행 / 2차 전문 4과목 100분 (일반토목 선발인원 등 세부사항 2027.01 초 공고 예정)'
      },
      source: { name: '2027년도 국가공무원 공채 일정 발표 및 PSAT 시행계획 (인사혁신처 2026.11.05 발표)', url: 'https://www.mpm.go.kr/mpm/comm/newsPress/newsPressRelease/?boardId=bbs_0000000000000029&cntId=4360&mode=view', psatUrl: 'https://www.mpm.go.kr/mpm/comm/noti/mpmNotice/?boardId=bbs_0000000000000205&cntId=1135&mode=view', verifiedDate: '2026.12.16' }
    },
    loc_7: {
      id: 'loc_7',
      noticeId: 'loc_7:2027_mois_117977',
      name: '지방직 7급 (일반토목)',
      year: '2027',
      round: '2027년도 지방공무원 7급 임용시험 (국어 PSAT 기본 대체)',
      series: '시설직렬(일반토목 7급)',
      track: 'civil_service',
      civilSub: 'loc_7',
      applicationStatus: 'upcoming_2027',
      applicationStatusBadge: '🔵 2027 일정 공개 (원서접수 7.12~7.16 · 필기 10.16 · 국어→PSAT 기본)',
      noticeStatusLabel: '2027년 지방직 7급 일정 공개 (원서접수 2027.07.12~07.16 · 필기 2027.10.16 · 국어 과목은 PSAT 기본[접수 5.17~5.21 · 시험 7.10]으로 대체)',
      cutoffInfo: '2027년 지방직 7급 기준: 국어를 PSAT 기본으로 대체하며, 영어(토익 700+ 등)·한능검(2급+) 인정 기준일 및 전공 4과목 필기·접수 일정은 각 지자체 시행계획 공고문 확인 필수',
      prerequisites: {
        lang: '영어 능력검정시험 (TOEIC 700+ 등 · 지자체 공고 기준일까지 발표·등록 필수)',
        history: '한국사능력검정시험 2급 이상 (지자체 공고 기준일까지 발표·등록 필수)'
      },
      statutoryBonuses: {
        engineer: { rate: 5, label: '토목기사 및 관련 기사 5% (2차 전공 필기 가점)' },
        industrial: { rate: 3, label: '산업기사 3% (2차 전공 필기 가점)' }
      },
      examInfo: {
        subjects: '2027년 개편: 국어를 PSAT 기본으로 대체 + 2차 전공 4과목(물리학개론, 응용역학, 수리수문학, 토질역학) 지필 → 지자체별 면접',
        time: '국어 PSAT 기본 대체 분리 시행 (지자체별 접수·전공 필기 일정은 해당 시·도 공고 확인)'
      },
      source: { name: '행정안전부 지방직 7급 시험 개편(국어 PSAT 기본 대체) · 2027년도 지방공무원 임용시험 일정 (지자체 원서접수센터 2026.11.26 공고)', url: 'https://www.mois.go.kr/frt/bbs/type010/commonSelectBoardArticle.do?bbsId=BBSMSTR_000000000008&nttId=117977', localUrl: 'https://local.gosi.go.kr', verifiedDate: '2026.12.16' }
    },
    const_major: {
      id: 'const_major',
      noticeId: 'const_major:2026_ref',
      name: '대형 종합건설사 (시평 상위권)',
      year: '2026',
      round: '상·하반기 대졸 신입공채 대표 기준',
      series: '토목시공·공무',
      track: 'construction',
      applicationStatus: 'reference',
      applicationStatusBadge: '⚪ 상·하반기 기업별 공채 일정 확인 (업계 대표 준비 기준)',
      cutoffInfo: '인정 기준: 기업별 서류 접수 마감일 기준 공인어학(OPIc/토스 등) 및 기사 자격 취득 여부 확인'
    },
    design_major: {
      id: 'design_major',
      noticeId: 'design_major:2026_ref',
      name: '메이저 종합설계사 (엔지니어링)',
      year: '2026',
      round: '대졸 신입/수시채용 대표 기준',
      series: '구조·지반·도로·수자원·철도 설계',
      track: 'consulting',
      applicationStatus: 'reference',
      applicationStatusBadge: '⚪ 기업별 공채·수시채용 일정 확인 (업계 대표 준비 기준)',
      cutoffInfo: '인정 기준: 채용공고별 서류 마감일 기준 토목기사 및 학부 성적·포트폴리오 제출'
    },
    safety_major: {
      id: 'safety_major',
      noticeId: 'safety_major:2026_law_ref',
      name: '건설안전·시설물진단 전문직',
      year: '2026',
      round: '법정 안전관리자 자격 기준(별표 4) · 안전진단전문기관 등록기준(별표 11) 구분 확인',
      series: '건설안전관리(안전관리자) · 시설물 정밀안전진단(안전진단전문기관 등록기준·기술인력)',
      track: 'safety',
      applicationStatus: 'reference',
      applicationStatusBadge: '⚪ 상시·수시 채용 (법정 선임·진단기관 등록기준 별도 확인)',
      cutoffInfo: '직무별 법정 기준 구분 확인 필수: ① 안전관리자 선임은 산업안전보건법 시행령 [별표 4](건설안전·산업안전기사 외에 안전 관련 학위·실무경력 등 다른 법정 인정 경로 존재), ② 안전진단전문기관 등록기준(기술인력)은 시설물안전법 시행령 [별표 11](등록 분야[교량·터널/수리/항만 등]·건설기술인 기술등급·법정 교육과정 이수 등 추가 조건 확인 필수)',
      safetyManagerLawUrl: 'https://www.law.go.kr/LSW/lsInfoP.do?ancYnChk=0&lsId=003786',
      safetyManagerCriteriaPdfUrl: 'https://law.go.kr/lbook/lbFileDownload.do?flExt=pdf&lbookConflSeq=100139&lbookSeq=100665',
      diagnosisTechLawUrl: 'https://www.law.go.kr/LSW/flDownload.do?bylClsCd=110201&flSeq=159691383&gubun='
    }
  };
  window.RECRUIT_RULES = RECRUIT_RULES;

  // [v10.0 NEW] 공고번호(noticeId) 단위 기준일 확인 키 반환 헬퍼
  // 같은 기관의 새 공고가 반영되면 noticeId가 달라져 이전 회차의 확인 표시가 자동 해제됨
  window.getNoticeVerificationKey = function(compKeyArg) {
    const compKey = compKeyArg || 'ex_corp';
    const rules = (typeof RECRUIT_RULES !== 'undefined') ? RECRUIT_RULES : (window.RECRUIT_RULES || {});
    const r = rules[compKey];
    return (r && r.noticeId) ? r.noticeId : compKey;
  };

  // [v10.0 Single Source of Truth] 자격 코드 → 한글 명칭 매핑 및 RECRUIT_RULES 기반 동적 판정·뷰 동기화 헬퍼 (LH 9종 기사 + 관련 기술사 전체 반영)
  const LICENSE_CODE_LABELS = {
    civil_eng: '토목기사',
    const_safety: '건설안전기사',
    ind_safety: '산업안전기사',
    eng_con: '콘크리트기사',
    eng_mat: '건설재료시험기사',
    eng_sur: '측량및지형공간정보기사',
    eng_rail: '철도토목기사',
    eng_ocean: '해양공학기사',
    eng_cadastre: '지적기사',
    eng_geol: '응용지질기사',
    pe_civil: '토목·건설 분야 기술사',
    ind_civil: '토목산업기사',
    ind_mat: '건설재료시험산업기사'
  };

  function isProfileMatchingLicenseList(profile, licCodes) {
    if (!Array.isArray(licCodes) || licCodes.length === 0) return false;
    const p = profile || {};
    const hasCivilEng = (p.civilEngState && p.civilEngState !== 'none') ? (p.civilEngState === 'certified') : !!p.hasCivilEng;
    const safetyType = p.safetyType || (p.hasSafety ? 'const_safety' : 'none');
    const hasConstSafety = (p.hasConstSafety !== undefined) ? p.hasConstSafety : (safetyType === 'const' || safetyType === 'const_safety' || safetyType === 'both');
    const hasIndSafety = (p.hasIndSafety !== undefined) ? p.hasIndSafety : (safetyType === 'ind_safety' || safetyType === 'both');
    const addLicVal = p.addLicVal || 'none';

    for (let i = 0; i < licCodes.length; i++) {
      const code = licCodes[i];
      if (code === 'civil_eng' && hasCivilEng) return true;
      if (code === 'const_safety' && hasConstSafety) return true;
      if (code === 'ind_safety' && hasIndSafety) return true;
      if (code === 'eng_con' && (addLicVal === 'eng_con' || addLicVal === 'eng_concrete')) return true;
      if (code === 'eng_mat' && (addLicVal === 'eng_mat' || addLicVal === 'eng_material')) return true;
      if (code === 'eng_sur' && (addLicVal === 'eng_sur' || addLicVal === 'eng_survey')) return true;
      if (code === 'eng_rail' && addLicVal === 'eng_rail') return true;
      if (code === 'eng_ocean' && addLicVal === 'eng_ocean') return true;
      if (code === 'eng_cadastre' && addLicVal === 'eng_cadastre') return true;
      if (code === 'eng_geol' && addLicVal === 'eng_geol') return true;
      if (code === 'pe_civil' && (addLicVal === 'pe_civil' || addLicVal.startsWith('pe_'))) return true;
      if (code === 'ind_civil' && addLicVal === 'ind_civil') return true;
      if (code === 'ind_mat' && (addLicVal === 'ind_mat' || addLicVal === 'ind_material')) return true;
    }
    return false;
  }
  window.isProfileMatchingLicenseList = isProfileMatchingLicenseList;

  function formatLicenseListLabel(licCodes) {
    if (!Array.isArray(licCodes) || licCodes.length === 0) return '토목기사';
    return licCodes.map(c => LICENSE_CODE_LABELS[c] || c).join(', ');
  }
  window.formatLicenseListLabel = formatLicenseListLabel;

  window.syncRecruitRulesToView = function() {
    const rules = (typeof RECRUIT_RULES !== 'undefined') ? RECRUIT_RULES : (window.RECRUIT_RULES || {});
    const targetDb = (typeof TARGET_COMPANY_DB !== 'undefined') ? TARGET_COMPANY_DB : (window.TARGET_COMPANY_DB || {});

    // 1) Sync RECRUIT_RULES -> TARGET_COMPANY_DB & RECRUIT_STANDARDS (단일 공고 데이터 연동)
    if (rules.ex_corp && targetDb.ex_corp) {
      const exLicLabel = formatLicenseListLabel(rules.ex_corp.mandatoryLicenses || rules.ex_corp.recognizedCivilEngineers || ['civil_eng']);
      const exLangLabel = (rules.ex_corp.mandatoryLang && rules.ex_corp.mandatoryLang.label) || 'TOEIC 700 · TEPS 264 · TOEIC Speaking IM2 · 영어 OPIc IM1 중 1개 이상';
      targetDb.ex_corp.essential = `[지원 필수조건] ${exLicLabel} 필수 (접수 마감일 ${rules.ex_corp.cutoffDate || '2026.09.22'}까지 최종합격 발표분 한함), 일반전형 어학(${exLangLabel})`;
      targetDb.ex_corp.paper = `${rules.ex_corp.screeningLabel || '서류 적격자 전원 필기 응시'} (모집인원: ${rules.ex_corp.quotaInfo || '토목(일반) 16명, 토목(교통) 8명'} · 필기 부가가점 공고 붙임 기준)`;
      if (rules.ex_corp.source && rules.ex_corp.source.url) {
        targetDb.ex_corp.link = rules.ex_corp.source.url;
        targetDb.ex_corp.officialNoticeUrl = rules.ex_corp.source.url;
      }
    }
    if (rules.lh_corp && targetDb.lh_corp) {
      const lhLicLabel = formatLicenseListLabel(rules.lh_corp.recognizedCivilEngineers || ['civil_eng', 'const_safety', 'eng_con', 'eng_mat', 'eng_sur', 'eng_rail', 'eng_ocean', 'eng_cadastre', 'eng_geol']);
      targetDb.lh_corp.essential = `[지원 필수조건] 직무 관련 기사 9종(${lhLicLabel}) 보유 (자격·어학 인정기준일 ${rules.lh_corp.cutoffDate || '2026.09.28'}까지 최종합격 발표분 한함 · 접수 마감 ${rules.lh_corp.applicationDeadline || '9.29 17시'}와 분리 · ※ 관련 기술사는 공고 12·18·19쪽 별도 우대조건 원문 확인) / [서류 평가항목] ${(rules.lh_corp.mandatoryLang && rules.lh_corp.mandatoryLang.label) || '어학 565점은 환산 기준이며 미제출 시에도 기본 28점 부여'}`;
      targetDb.lh_corp.paper = `${rules.lh_corp.screeningLabel || '서류 30배수 선발'} (모집인원: ${rules.lh_corp.quotaInfo || '전국 22명·수도권 22명'} · 최종합격 발표 ${rules.lh_corp.finalAnnouncementDate || '2026.12.17'})`;
    }
    ['seoul_9', 'nat_9', 'molit_7', 'loc_7'].forEach(k => {
      if (rules[k] && targetDb[k] && rules[k].statutoryBonuses) {
        const engR = (rules[k].statutoryBonuses.engineer && rules[k].statutoryBonuses.engineer.rate) ?? 5;
        const indR = (rules[k].statutoryBonuses.industrial && rules[k].statutoryBonuses.industrial.rate) ?? (k.includes('7') ? 3 : 5);
        targetDb[k].licenses = `법정 가산점: 토목기사 등 관련 기사 ${engR}%, 산업기사 ${indR}% 가산`;
        if (rules[k].examInfo && rules[k].examInfo.subjects) {
          targetDb[k].exam = rules[k].examInfo.subjects + (rules[k].examInfo.time ? ' / ' + rules[k].examInfo.time : '');
        }
        if (rules[k].source && rules[k].source.url) {
          targetDb[k].link = rules[k].source.url;
          targetDb[k].officialNoticeUrl = rules[k].source.url;
        }
      }
    });

    // 2) Sync RECRUIT_RULES -> Main Comparison Table DOM (비교표 단일 원천 동기화)
    if (typeof document !== 'undefined') {
      const el9Bonus = document.getElementById('comp-table-9-bonus');
      if (el9Bonus && rules.nat_9 && rules.nat_9.statutoryBonuses) {
        const eng9 = rules.nat_9.statutoryBonuses.engineer?.rate ?? 5;
        const ind9 = rules.nat_9.statutoryBonuses.industrial?.rate ?? 5;
        el9Bonus.innerHTML = `· <strong>자격증 가산점:</strong> 토목기사 ${eng9}%, 토목산업기사 ${ind9}% 과목별 가산 적용 (필기 전일까지 등록 필수)<br>· ${rules.nat_9.screeningLabel || '서류 정량평가 없음'}, 컴활 가산점 전면 폐지`;
      }
      const el7Bonus = document.getElementById('comp-table-7-bonus');
      if (el7Bonus && rules.molit_7 && rules.molit_7.statutoryBonuses) {
        const eng7 = rules.molit_7.statutoryBonuses.engineer?.rate ?? 5;
        const ind7 = rules.molit_7.statutoryBonuses.industrial?.rate ?? 3;
        el7Bonus.innerHTML = `· <strong>자격증 가산점:</strong> 토목기사 ${eng7}%, 토목산업기사 ${ind7}% 과목별 가산 (2차 전문과목 가산 적용)<br>· 서류 정량평가 없음, 컴활 가산점 전면 폐지`;
      }
      const elLhReq = document.getElementById('comp-table-lh-req');
      if (elLhReq && rules.lh_corp) {
        const lhLics = formatLicenseListLabel(rules.lh_corp.recognizedCivilEngineers);
        const unrec = Array.isArray(rules.lh_corp.unrecognizedLicenses) && rules.lh_corp.unrecognizedLicenses.length > 0
          ? ` / ${formatLicenseListLabel(rules.lh_corp.unrecognizedLicenses)} 불인정`
          : '';
        elLhReq.innerHTML = `${lhLics} 등 기사 9종 인정 (<strong>자격·어학 인정 기준: ${rules.lh_corp.cutoffDate || '2026.09.28'}까지</strong> / 접수 마감: ${rules.lh_corp.applicationDeadline || '2026.09.29 17:00'} · 최종합격 발표 ${rules.lh_corp.finalAnnouncementDate || '2026.12.17'} · ※ 기술사는 공고 12·18·19쪽 별도 우대조건 확인${unrec})`;
      }
      const elExReq = document.getElementById('comp-table-ex-req');
      const elExPaper = document.getElementById('comp-table-ex-paper');
      if (rules.ex_corp) {
        const exLics = formatLicenseListLabel(rules.ex_corp.mandatoryLicenses || ['civil_eng']);
        const exLangText = rules.ex_corp.mandatoryLang?.label || 'TOEIC 700 · TEPS 264 · TOEIC Speaking IM2 · 영어 OPIc IM1 중 1개 이상';
        if (elExReq) {
          elExReq.innerHTML = `${exLics} 필수 보유(접수 마감일 ${rules.ex_corp.cutoffDate || '2026.09.22'} 기준 최종합격자 한함) + 일반전형 어학 <strong>${exLangText}</strong> 충족자`;
        }
        if (elExPaper) {
          elExPaper.innerHTML = `· <strong>서류전형:</strong> ${rules.ex_corp.screeningLabel || '서류 적격자 전원 필기 응시 (적부 심사)'} — ${exLics} 및 인정 어학(${exLangText}) 충족 시 전원 응시<br>· <strong>모집인원(2026 하반기):</strong> ${rules.ex_corp.quotaInfo || '토목(일반) 16명, 토목(교통) 8명'}<br>· <a href="${rules.ex_corp.source?.url || 'https://www.korea.kr/archive/recruitInfoView.do?dataId=394067'}" target="_blank" rel="noopener noreferrer" class="text-brand-600 hover:underline font-bold">한국도로공사 2026 하반기 공고 및 붙임 <i class="fa-solid fa-arrow-up-right-from-square text-[9px]"></i></a> 대조 필수`;
        }
      }
    }
  };

  // =========================================================================
  // RECRUIT_STANDARDS: 단일 진실 공급원 (공식 채용 기준 데이터베이스 v4.9 — 2026.11.05 기준)
  // =========================================================================
  const RECRUIT_STANDARDS = {
    civil_service: {
      nat_9: {
        name: '국가직 9급 (토목)',
        residence: '거주지 제한 없음',
        age: '18세 이상',
        exam: '2027년 국가직 9급 필기(2027.03.27 시행): 한국사는 한능검 심화 3급 이상(3.26까지 발표된 성적 인정 — 제82회 2027.02.13[접수 1.12~1.19])으로 대체, 나머지 4과목(국어, 영어, 응용역학개론, 토목설계) 각 25문항 총 100문항·110분 / 면접시험',
        addLicense: '토목기사 및 관련 기사 5%, 산업기사 5% 과목별 가산 (컴활 가산점 폐지, 기타 자격은 공고 가산대상 확인 필요)'
      },
      loc_9: {
        name: '지방직 9급 (일반토목)',
        residence: '모집 지자체·직류별 거주지 요건 확인 (당해 1월 1일 이전부터 주소지 또는 3년 이상 거주 / ※ 서울시 제한 없음, 경기도 등 일부 시·군 일반토목 직류 거주지 제한 완화·예외 규정 공고 확인 필요)',
        age: '18세 이상',
        exam: '2027년 지방직 9급 개편: 한국사는 한능검 심화 3급 이상 검정대체, 나머지 4과목(국어, 영어, 응용역학개론, 토목설계) 각 25문항 총 100문항·110분 / 지자체별 면접',
        addLicense: '토목기사 및 관련 기사 5%, 산업기사 5% 과목별 가산 (컴활 가산점 폐지, 기타 자격은 지자체 공고 확인 필요)'
      },
      nat_7: {
        name: '국가직 7급 (토목)',
        residence: '거주지 제한 없음',
        age: '18세 이상 (2024년 하향 개정)',
        requirements: '2027년 국가직 7급 일반토목: 영어 검정(토익 700+ / 텝스 340+ / 지텔프 65+ 등) 및 한국사능력검정시험 2급 이상 필수 (공채 원서접수 마감일인 2027년 7월 16일까지 발표된 성적 인정 · 일반토목 선발인원 등 세부사항은 2027년 1월 초 공고 예정)',
        exam: 'PSAT 기본(2027.07.10 시행)과 공채 원서접수(2027.07.12~16) 별개 진행 / 2차 전문 4과목 지필(물리학개론, 응용역학, 수리수문학, 토질역학 각 25문항 총 100문항, 100분) / 3차 면접',
        addLicense: '토목기사 및 관련 기사 5%, 산업기사 3% 2차 전문과목 가산'
      },
      loc_7: {
        name: '지방직 7급 (일반토목)',
        residence: '모집 지자체·직류별 거주지 요건 확인 (※ 서울시 제한 없음, 일부 지자체 토목직 완화 공고 확인 필요)',
        age: '18세 이상',
        requirements: '영어 검정(토익 700+ / 텝스 340+ / 지텔프 65+ 등) 및 한국사능력검정시험 2급 이상 필수 (지자체별 공고 마감일까지 발표·등록 필요 / 거주지 요건 확인 필요)',
        exam: '2027년 지방직 7급 개편: 국어를 PSAT 기본으로 대체 + 2차 전공 4과목(물리학개론, 응용역학, 수리수문학, 토질역학) 지필 / 지자체별 면접 (지자체별 접수·전공 필기 일정은 해당 공고 확인)',
        addLicense: '토목기사 및 관련 기사 5%, 산업기사 3% 전공과목 가산'
      }
    },
    public: {
      name: '주요 SOC 공기업',
      requirements: '기관별 공고 기준 상이 (코레일 2027 상반기[2월 공고 계획]: 필수 자격 없음, 서류 어학 40점+자격증 60점으로 10배수 이내 / 한국도로공사 2026 하반기[9.22 마감, 일반 16·교통 8명]: 토목기사 필수 + 일반전형 어학[TOEIC 700·TEPS 264·토스 IM2·OPIc IM1 중 택1] 필수 / LH 2026 하반기[9.29 17시 마감, 전국 22·수도권 22명]: 기사 9종 지원필수[9.28까지 취득], 어학 565점은 서류 환산 기준이며 미제출 시에도 기본 28점 부여)',
      exam: '기관별 서류전형(도로공사: 적격자 전원 필기 응시[적부] / LH: 서류 30배수 선발 등 기관별 상이) ➡️ 2차 필기시험(직업기초능력평가 NCS + 직무수행능력 전공필기) ➡️ 3차 직무/인성 면접 (최종 합격은 필기와 면접 합산 평가)',
      addPoints: '기관별 가점 적용 전형 상이 (LH: 한국사 2급+·컴활 1~2급·복수기사 등 서류 정량배점[9.28까지 발표분] / 한국도로공사: 서류 적부 후 필기전형 부가가점 공고 붙임 기준 적용)'
    },
    construction: {
      name: '시공사 (건설사)',
      requirements: '학위·학점(3.0+ 권장) + 토목기사 보유자 우대 + 어학 스피킹(토스 IM2/120+ or 오픽 IM2+)',
      exam: '서류전형 ➡️ 인적성검사(HMAT, GSAT 등) ➡️ 1차 직무/PT면접 ➡️ 2차 임원면접'
    },
    consulting: {
      name: '설계사 (엔지니어링)',
      requirements: '학점 3.5+ 권장 + 토목기사 + 전산해석(MIDAS)/CAD 포트폴리오',
      exam: '서류전형 ➡️ 4대 역학 구술면접 및 도면 판독 포트폴리오 기술면접 ➡️ 임원면접'
    },
    safety: {
      name: '건설안전·시설물진단 전문직',
      requirements: '직무별 법정 기준 구분 확인 필수 — ① 안전관리자 선임: 건설안전기사·산업안전기사 대표 인정(산업안전보건법 시행령 [별표 4], 안전 관련 학위·산업기사+실무경력 등 타 법정 인정 경로 존재 / 자격증 미선택 시 입력 정보로는 확인되지 않음) / ② 안전진단전문기관 등록기준 기술인력: 토목기사 등 관련 자격 외에 등록 분야(교량·터널/수리/항만 등)·건설기술인 기술등급·법정 교육과정 이수 등 추가 조건 확인 필수(시설물안전법 시행령 [별표 11] 안전진단전문기관 등록기준)',
      exam: '서류전형(직무별 법정 자격·인정경로·기관 등록기준 기술등급 요건 대조) ➡️ 위험성평가(KOSHA-MS)·중대재해처벌법 또는 시설물안전법·비파괴진단 실무면접 ➡️ 임원면접'
    }
  };

  // [v5.6 NEW] 표준 출처 및 원문 링크 생성 헬퍼 함수
  window.getSourceAttribution = function(docTitle) {
    const isWeb = typeof window !== 'undefined' && window.location && window.location.href && !window.location.href.startsWith('file:');
    const urlStr = isWeb ? window.location.href : 'Civil Navigator (토목공학과 학부생을 위한 진로 가이드맵)';
    return '\n\n' +
      '--------------------------------------------------\n' +
      '📌 ' + (docTitle || 'Civil Navigator') + '\n' +
      '출처: Civil Navigator | 제작: 이석호\n' +
      '원문 주소: ' + urlStr + '\n' +
      '※ 개인 학습을 위한 활용과 원문 링크 공유를 환영합니다.\n' +
      '--------------------------------------------------';
  };

  // =========================================================================
  // [v10.3 Single Source of Truth] 단일 통합 스펙 프로필 추출 함수
  // calculateScore, evaluateApplication, getMissingRequirementsData, copySpecSummary 공통 사용
  // =========================================================================
  function getSpecChecklistProfile() {
    const selCivilEngState = document.getElementById('sel_civil_eng_state');
    const chkCivilEng = document.getElementById('chk_civil_eng');
    const selSafetyType = document.getElementById('sel_safety_type');
    const chkSafety = document.getElementById('chk_safety');
    const selAddLic = document.getElementById('sel_add_license') || document.getElementById('sel_add_lic');
    const chkToeic = document.getElementById('chk_toeic');
    const chkSpeaking = document.getElementById('chk_speaking');
    const selHist = document.getElementById('sel_history') || document.getElementById('sel_hist_grade');
    const selCom = document.getElementById('sel_com');
    const chkCom = document.getElementById('chk_com');
    const chkGpa = document.getElementById('chk_gpa');
    const chkTool = document.getElementById('chk_tool');
    const chkIntern = document.getElementById('chk_intern');

    const civilEngState = (selCivilEngState && selCivilEngState.value) ? selCivilEngState.value : 'none';
    const hasCivilEng = (civilEngState === 'certified');
    const safetyType = (selSafetyType && selSafetyType.value) ? selSafetyType.value : 'none';
    const hasSafety = (safetyType !== 'none');
    
    let addLicVal = (selAddLic && selAddLic.value) ? selAddLic.value : 'none';
    if (addLicVal === 'legacy_need_reselect' && typeof safeStorage !== 'undefined') {
      addLicVal = safeStorage.getItem('civil_nav_add_lic') || 'none';
    }

    const hasToeic = Boolean(chkToeic && chkToeic.checked);
    const hasSpeaking = Boolean(chkSpeaking && chkSpeaking.checked);
    const selHistVal = (selHist && selHist.value) ? selHist.value : 'none';

    // [v10.6] 컴퓨터활용능력 1급/2급 분리 및 하위호환 처리
    let comVal = 'none';
    if (selCom && selCom.value) {
      comVal = selCom.value;
    } else if (chkCom && chkCom.checked) {
      comVal = 'com_1';
    } else if (typeof safeStorage !== 'undefined') {
      const storedCom = safeStorage.getItem('civil_nav_com');
      if (storedCom) comVal = storedCom;
    }
    const hasCom1 = (comVal === 'com_1');
    const hasCom2 = (comVal === 'com_2');
    const hasCom = (comVal === 'com_1' || comVal === 'com_2');

    const hasGpa = Boolean(chkGpa && chkGpa.checked);
    const hasTool = Boolean(chkTool && chkTool.checked);
    const hasIntern = Boolean(chkIntern && chkIntern.checked);

    const rawAddLicVal = (selAddLic && selAddLic.value) ? selAddLic.value : 'none';
    let storedAddLicVal = rawAddLicVal;
    if (rawAddLicVal === 'legacy_need_reselect' && typeof safeStorage !== 'undefined') {
      storedAddLicVal = safeStorage.getItem('civil_nav_add_lic') || 'none';
    }

    // [v10.0 자격 등급(Grade) 분류 — LH 9종 기사 및 기술사 포함]
    // legacy_need_reselect: 이전 저장값이 있어도 재선택 전까지는 절대 충족(기사)으로 인정하지 않음
    const addLicGrade = (() => {
      if (rawAddLicVal === 'legacy_need_reselect') return 'need_reselect';
      if (!rawAddLicVal || rawAddLicVal === 'none') return 'none';
      if (rawAddLicVal.startsWith('eng_') || rawAddLicVal.startsWith('pe_')) return 'engineer';
      if (rawAddLicVal.startsWith('ind_')) return 'industrial';
      if (rawAddLicVal === 'other') return 'other';
      return 'need_reselect';
    })();

    // [v10.0 자격 종목(Item) 분류]
    const addLicItem = (() => {
      if (rawAddLicVal === 'legacy_need_reselect') return 'legacy';
      if (!rawAddLicVal || rawAddLicVal === 'none') return 'none';
      if (rawAddLicVal === 'eng_con' || rawAddLicVal === 'eng_concrete') return 'concrete';
      if (rawAddLicVal === 'eng_mat' || rawAddLicVal === 'eng_material' || rawAddLicVal === 'ind_mat' || rawAddLicVal === 'ind_material') return 'material';
      if (rawAddLicVal === 'eng_sur' || rawAddLicVal === 'eng_survey') return 'survey';
      if (rawAddLicVal === 'eng_rail') return 'rail';
      if (rawAddLicVal === 'eng_ocean') return 'ocean';
      if (rawAddLicVal === 'eng_cadastre') return 'cadastre';
      if (rawAddLicVal === 'eng_geol') return 'geol';
      if (rawAddLicVal === 'pe_civil' || rawAddLicVal.startsWith('pe_')) return 'pe_civil';
      if (rawAddLicVal === 'ind_civil') return 'civil';
      if (rawAddLicVal === 'other') return 'other';
      return 'unknown';
    })();

    // [v10.0 자격 취득 상태(Status) 분류]
    const addLicStatus = (() => {
      if (addLicGrade === 'engineer' || addLicGrade === 'industrial') return 'certified';
      if (addLicGrade === 'other') return 'unconfirmed';
      if (addLicGrade === 'need_reselect') return 'need_reselect';
      return 'none';
    })();

    // [v10.0 자격 취득일·어학 유효기간 확인 상태 분리 — 공고번호(noticeId)·자격 변경 시 자동 미확인 전환]
    const compSelectorEl = document.getElementById('target_company_selector');
    const currentCompKey = (compSelectorEl && compSelectorEl.value) ? compSelectorEl.value : 'ex_corp';
    const currentNoticeKey = (typeof window.getNoticeVerificationKey === 'function')
      ? window.getNoticeVerificationKey(currentCompKey)
      : currentCompKey;
    const currentSpecSig = [civilEngState, safetyType, rawAddLicVal, hasToeic ? '1' : '0', hasSpeaking ? '1' : '0', selHistVal, comVal].join('|');

    const selCutoffEl = document.getElementById('sel_cutoff_verify');
    let cutoffVerifyState = (selCutoffEl && selCutoffEl.value) ? selCutoffEl.value : 'unverified';
    if ((!selCutoffEl || !selCutoffEl.value) && typeof safeStorage !== 'undefined') {
      const savedCutoff = safeStorage.getItem('civil_nav_cutoff_verify');
      if (savedCutoff) cutoffVerifyState = savedCutoff;
    }

    if (cutoffVerifyState === 'verified') {
      if (!window._cutoffVerifiedTargetKey) {
        const savedTarget = (typeof safeStorage !== 'undefined' && safeStorage) ? safeStorage.getItem('civil_nav_cutoff_verify_target') : null;
        // 공고번호(noticeId) 단위로 대조: 구버전 기관명('ex_corp' 등)만 저장된 경우나 다른 공고번호인 경우 즉시 미확인으로 초기화
        if (savedTarget && savedTarget !== currentNoticeKey) {
          cutoffVerifyState = 'unverified';
          window._cutoffVerifiedTargetKey = null;
          window._cutoffVerifiedSpecSig = null;
          if (selCutoffEl) selCutoffEl.value = 'unverified';
          if (typeof safeStorage !== 'undefined' && safeStorage && !window._isAppBooting) {
            safeStorage.setItem('civil_nav_cutoff_verify', 'unverified');
            safeStorage.removeItem('civil_nav_cutoff_verify_target');
          }
        } else {
          window._cutoffVerifiedTargetKey = currentNoticeKey;
          window._cutoffVerifiedSpecSig = currentSpecSig;
          if (typeof safeStorage !== 'undefined' && safeStorage && !window._isAppBooting && !window._isAppResetting) {
            safeStorage.setItem('civil_nav_cutoff_verify_target', window._cutoffVerifiedTargetKey);
          }
        }
      } else if (window._cutoffVerifiedTargetKey !== currentNoticeKey || (window._cutoffVerifiedSpecSig && window._cutoffVerifiedSpecSig !== currentSpecSig)) {
        cutoffVerifyState = 'unverified';
        window._cutoffVerifiedTargetKey = null;
        window._cutoffVerifiedSpecSig = null;
        if (selCutoffEl) selCutoffEl.value = 'unverified';
        if (typeof safeStorage !== 'undefined' && safeStorage && !window._isAppBooting) {
          safeStorage.setItem('civil_nav_cutoff_verify', 'unverified');
          safeStorage.removeItem('civil_nav_cutoff_verify_target');
        }
      } else if (!window._cutoffVerifiedSpecSig) {
        window._cutoffVerifiedSpecSig = currentSpecSig;
      }
    } else {
      window._cutoffVerifiedTargetKey = null;
      window._cutoffVerifiedSpecSig = null;
    }
    const cutoffVerified = (cutoffVerifyState === 'verified');
    const cutoffVerifiedTarget = cutoffVerified ? (window._cutoffVerifiedTargetKey || currentNoticeKey) : null;

    // [단일 원천 종합 플래그 - v10.0 정밀화]
    // hasConstSafety: 건설안전기사 (LH 토목, 도로공사 등 토목 직무 인정)
    const hasConstSafety = (safetyType === 'const' || safetyType === 'const_safety' || safetyType === 'both');
    // hasIndSafety: 산업안전기사 (안전관리자 법정선임 자격이나, LH 토목 직무 인정 목록에는 미포함)
    const hasIndSafety = (safetyType === 'ind_safety');
    // hasPeCivil: 토목·건설 분야 기술사 (LH 등 별도 우대전형·인정종목 원문 대조 대상)
    const hasPeCivil = (addLicItem === 'pe_civil' || rawAddLicVal === 'pe_civil');
    
    // isRecognizedEng: 일반 토목 직무 인정 기사·기술사 (9종 기사 + 관련 기술사)
    const isRecognizedEng = (addLicGrade === 'engineer') || hasConstSafety;
    // isRecognizedInd: 공인된 산업기사(Industrial) 자격증
    const isRecognizedInd = (addLicGrade === 'industrial') || (safetyType === 'indus');
    // hasEngineerLicense: 토목기사 최종취득, 안전기사, 추가직무기사·기술사 중 최소 1개 보유 여부
    const hasEngineerLicense = hasCivilEng || hasConstSafety || (addLicGrade === 'engineer');
    // hasLhCivilEng: LH 2026 토목 직무 공식 공고 일반전형 인정 기사 9종 (기술사는 별도 우대전형 안내로 분리, 산업안전기사 제외)
    const lhRecognizedAddItems = ['concrete', 'material', 'survey', 'rail', 'ocean', 'cadastre', 'geol'];
    const lhRecognizedRawVals = ['eng_con', 'eng_concrete', 'eng_mat', 'eng_material', 'eng_sur', 'eng_survey', 'eng_rail', 'eng_ocean', 'eng_cadastre', 'eng_geol'];
    const hasLhCivilEng = hasCivilEng || hasConstSafety || (addLicGrade === 'engineer' && (lhRecognizedAddItems.includes(addLicItem) || lhRecognizedRawVals.includes(rawAddLicVal)));
    const hasIndustrialLicense = (addLicGrade === 'industrial');
    const hasUnconfirmedLicense = (addLicGrade === 'other' || addLicGrade === 'need_reselect');

    return {
      civilEngState,
      hasCivilEng,
      safetyType,
      hasSafety,
      addLicVal: rawAddLicVal,
      storedAddLicVal,
      addLicGrade,
      addLicItem,
      addLicStatus,
      cutoffVerifyState,
      cutoffVerified,
      cutoffVerifiedTarget,
      hasPeCivil,
      hasEngineerLicense,
      hasIndustrialLicense,
      hasUnconfirmedLicense,
      hasToeic,
      hasSpeaking,
      selHistVal,
      comVal,
      hasCom1,
      hasCom2,
      hasCom,
      hasConstSafety,
      hasIndSafety,
      hasLhCivilEng,
      hasGpa,
      hasTool,
      hasIntern,
      isRecognizedEng,
      isRecognizedInd
    };
  }
  window.getSpecChecklistProfile = getSpecChecklistProfile;

  window.onCutoffVerifyChange = function() {
    const selCutoffEl = document.getElementById('sel_cutoff_verify');
    const compSel = document.getElementById('target_company_selector');
    const curComp = (compSel && compSel.value) || 'ex_corp';
    const curNoticeKey = (typeof window.getNoticeVerificationKey === 'function')
      ? window.getNoticeVerificationKey(curComp)
      : curComp;
    if (selCutoffEl && selCutoffEl.value === 'verified') {
      window._cutoffVerifiedTargetKey = curNoticeKey;
      window._cutoffVerifiedSpecSig = null;
      if (typeof safeStorage !== 'undefined' && safeStorage) {
        safeStorage.setItem('civil_nav_cutoff_verify', 'verified');
        safeStorage.setItem('civil_nav_cutoff_verify_target', curNoticeKey);
      }
    } else {
      window._cutoffVerifiedTargetKey = null;
      window._cutoffVerifiedSpecSig = null;
      if (typeof safeStorage !== 'undefined' && safeStorage) {
        safeStorage.setItem('civil_nav_cutoff_verify', 'unverified');
        safeStorage.removeItem('civil_nav_cutoff_verify_target');
      }
    }
    if (typeof window.calculateScore === 'function') window.calculateScore();
  };

  window.copySpecSummary = function() {
    const profile = getSpecChecklistProfile();
    const compSelector = document.getElementById('target_company_selector');
    const compKey = (compSelector && compSelector.value) || 'ex_corp';
    const db = (typeof TARGET_COMPANY_DB !== 'undefined' ? TARGET_COMPANY_DB : (window.TARGET_COMPANY_DB || {}));
    const targetName = (db[compKey] && db[compKey].name) ? db[compKey].name : '목표 기관/기업';

    const ceStateMap = {
      certified: '최종 취득 (자격증 보유)',
      final: '실기 응시 (결과 대기)',
      written: '필기 합격 (실기 준비 중)',
      none: '미취득 (준비 전)'
    };
    const ceText = ceStateMap[profile.civilEngState] || '미취득';

    const safeMap = {
      const_safety: '건설안전기사',
      ind_safety: '산업안전기사',
      both: '건설안전 + 산업안전',
      none: '없음'
    };
    const safeText = safeMap[profile.safetyType] || '없음';

    const addLicMap = {
      eng_con: '콘크리트기사',
      eng_concrete: '콘크리트기사',
      eng_mat: '건설재료시험기사',
      eng_material: '건설재료시험기사',
      eng_sur: '측량및지형공간정보기사',
      eng_survey: '측량및지형공간정보기사',
      eng_rail: '철도토목기사',
      eng_ocean: '해양공학기사',
      eng_cadastre: '지적기사',
      eng_geol: '응용지질기사',
      pe_civil: '토목·건설 분야 기술사',
      ind_civil: '토목산업기사',
      ind_mat: '건설재료시험산업기사',
      ind_material: '건설재료시험산업기사',
      other: '기타 전공 직무자격',
      none: '없음'
    };
    const addLicText = addLicMap[profile.addLicVal] || (profile.addLicVal !== 'none' ? profile.addLicVal : '없음');

    const histMap = {
      lv1: '심화 1급',
      lv2: '심화 2급',
      lv3: '심화 3급',
      none: '없음'
    };
    const histText = histMap[profile.selHistVal] || '없음';

    const lines = [
      '📋 [Civil Navigator] 스펙 요약',
      '목표: ' + targetName,
      '토목기사: ' + ceText,
      '안전 자격: ' + safeText
    ];

    if (profile.addLicVal && profile.addLicVal !== 'none') {
      if (profile.addLicGrade === 'engineer' || profile.addLicGrade === 'industrial') {
        lines.push('추가 직무자격: ' + addLicText);
      } else if (profile.addLicGrade === 'other') {
        lines.push('추가 직무자격: 기타 전공 직무자격 (공고별 인정 확인 필요)');
      } else if (profile.addLicGrade === 'need_reselect') {
        lines.push('추가 직무자격: 종목 재확인 필요 (이전 기록)');
      }
    }
    lines.push('공인어학: ' + (profile.hasToeic ? '기준 이상 보유(TOEIC 700+ 등)' : (profile.hasSpeaking ? '스피킹 성적 보유' : '미보유/준비 전')));
    if (profile.selHistVal && profile.selHistVal !== 'none') {
      lines.push('한국사: ' + histText);
    }
    if (profile.hasCom1) lines.push('사무/가점: 컴퓨터활용능력 1급 (LH 서류 IT배점 · 도공 필기 부가가점 별첨 확인)');
    else if (profile.hasCom2) lines.push('사무/가점: 컴퓨터활용능력 2급 (LH 서류 IT배점 인정)');
    else if (profile.comVal === 'need_reselect') lines.push('사무/가점: 기존 IT 자격 보유 기록 (컴활 1급/사무자동화 중 재선택 필요)');
    if (profile.hasGpa) lines.push('학점: 3.5 이상');
    if (profile.hasTool) lines.push('설계 툴: CAD/구조해석 실습');
    if (profile.hasIntern) lines.push('직무 경험: 현장실습/인턴십');

    lines.push('별도 확인: 자격 인정 마감일 · 성적 사전등록 유효기간');

    const copyText = lines.join('\n');

    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(copyText).then(() => {
        if (typeof showToast === 'function') {
          showToast('스펙 요약이 클립보드에 복사되었습니다.');
        } else {
          alert('스펙 요약이 클립보드에 복사되었습니다.');
        }
      }).catch(() => {
        alert(copyText);
      });
    } else {
      alert(copyText);
    }
    return copyText;
  };

  window.copyQuizSummary = function(top1, score, top2, top3, q11) {
    const text = '[Civil Navigator] 12문항 6축 진로 선호 탐색 결과\n' +
                 '🏆 1순위 우선 탐색 추천: ' + top1 + ' (응답 기반 탐색 추천)\n' +
                 '🥈 2순위 추천 진로: ' + top2 + '\n' +
                 '🥉 3순위 추천 진로: ' + top3 + '\n' +
                 (q11 ? '⏱️ 수험 준비 유형: ' + q11 : '') +
                 window.getSourceAttribution('12문항 6축 진로 선호 탐색 결과');

    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(() => {
        alert('📋 1순위 진로 선호 탐색 결과가 클립보드에 복사되었습니다!\n에브리타임(에타)이나 카톡방에 공유해보세요.');
      }).catch(() => fallbackCopy(text));
    } else {
      fallbackCopy(text);
    }
    return text;
  };

  window.fallbackCopy = function(text) {
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    ta.style.left = '-9999px';
    document.body.appendChild(ta);
    ta.focus();
    ta.select();
    try {
      const successful = document.execCommand('copy');
      if (successful) {
        alert('📋 클립보드에 복사되었습니다!');
      } else {
        prompt('클립보드 자동 복사가 지원되지 않는 환경입니다. 아래 텍스트를 직접 복사(Ctrl+C)하세요:', text);
      }
    } catch (e) {
      prompt('클립보드 자동 복사가 지원되지 않는 환경입니다. 아래 텍스트를 직접 복사(Ctrl+C)하세요:', text);
    }
    document.body.removeChild(ta);
  };
  const fallbackCopy = window.fallbackCopy;

  window.restartQuiz = function() {
    if (typeof window.resetQuiz === 'function') {
      window.resetQuiz();
    } else {
      safeStorage.removeItem('civil_quiz_completed');
      safeStorage.removeItem('civil_quiz_answers');
      safeStorage.removeItem('civil_quiz_step');
      if (typeof renderQuizStep === 'function') renderQuizStep(1);
    }
    const modalWrap = document.getElementById('quiz-modal');
    if (modalWrap) modalWrap.scrollTop = 0;
  };

  
  window.syncCivilEngFromCheckbox = function() {
    const chk = document.getElementById('chk_civil_eng');
    const sel = document.getElementById('sel_civil_eng_state');
    if (chk && sel) {
      if (chk.checked) {
        if (sel.value !== 'certified') sel.value = 'certified';
      } else {
        if (sel.value === 'certified') sel.value = 'none';
      }
    }
  };

  window.syncCivilEngFromSelect = function() {
    const chk = document.getElementById('chk_civil_eng');
    const sel = document.getElementById('sel_civil_eng_state');
    if (chk && sel) {
      chk.checked = (sel.value === 'certified');
    }
  };

  window.syncSafetyFromCheckbox = function() {
    const chk = document.getElementById('chk_safety');
    const sel = document.getElementById('sel_safety_type');
    if (chk && sel) {
      if (chk.checked) {
        if (sel.value === 'none') sel.value = 'const_safety';
      } else {
        sel.value = 'none';
      }
    }
  };

  window.syncSafetyFromSelect = function() {
    const chk = document.getElementById('chk_safety');
    const sel = document.getElementById('sel_safety_type');
    if (chk && sel) {
      chk.checked = (sel.value !== 'none');
    }
  };

  // =================================================================
  // [v9.1 NEW] 단일 통합 채용요건 평가 엔진 (evaluateApplication)
  // Single Source of Truth for Spec Readiness & Company Eligibility
  // =================================================================
          function evaluateApplication(profile, targetKey, trackArg, civilSubArg) {
    const p = profile || {};
    const hasCivilEng = (p.civilEngState && p.civilEngState !== 'none') ? (p.civilEngState === 'certified') : !!p.hasCivilEng;
    const civilEngState = p.civilEngState || (hasCivilEng ? 'certified' : 'none');
    const addLicVal = p.addLicVal || 'none';
    const addLicGrade = p.addLicGrade || (() => {
      if (addLicVal.startsWith('eng_') || addLicVal.startsWith('pe_')) return 'engineer';
      if (addLicVal.startsWith('ind_')) return 'industrial';
      if (addLicVal === 'other') return 'other';
      if (addLicVal === 'legacy_need_reselect') return 'need_reselect';
      return 'none';
    })();
    const hasSafety = (p.safetyType && p.safetyType !== 'none') ? true : !!p.hasSafety;
    const safetyType = p.safetyType || (hasSafety ? 'const_safety' : 'none');
    const hasToeic = !!p.hasToeic;
    const hasSpeaking = !!p.hasSpeaking;
    const selHistVal = p.selHistVal || 'none';
    const comVal = p.comVal || (p.hasCom ? 'com_1' : 'none');
    const hasCom1 = (comVal === 'com_1');
    const hasCom2 = (comVal === 'com_2');
    const hasCom = (comVal === 'com_1' || comVal === 'com_2');
    const hasConstSafety = (p.hasConstSafety !== undefined) ? p.hasConstSafety : (safetyType === 'const' || safetyType === 'const_safety' || safetyType === 'both');
    const hasIndSafety = (p.hasIndSafety !== undefined) ? p.hasIndSafety : (safetyType === 'ind_safety');
    const hasGpa = !!p.hasGpa;
    const hasTool = !!p.hasTool;
    const hasIntern = !!p.hasIntern;
    const hasPeCivil = (p.hasPeCivil !== undefined) ? !!p.hasPeCivil : (addLicVal === 'pe_civil' || addLicVal.startsWith('pe_'));

    const isRecognizedEng = (p.isRecognizedEng !== undefined)
      ? p.isRecognizedEng
      : ((addLicGrade === 'engineer') || hasConstSafety);
    const hasLhCivilEng = (p.hasLhCivilEng !== undefined)
      ? p.hasLhCivilEng
      : (hasCivilEng || hasConstSafety || (addLicGrade === 'engineer' && ['eng_con', 'eng_mat', 'eng_sur', 'eng_rail', 'eng_ocean', 'eng_cadastre', 'eng_geol'].includes(addLicVal)));
    const isRecognizedInd = (p.isRecognizedInd !== undefined)
      ? p.isRecognizedInd
      : ((addLicGrade === 'industrial') || safetyType === 'indus');
    const hasEngineerLicense = (p.hasEngineerLicense !== undefined)
      ? p.hasEngineerLicense
      : (hasCivilEng || hasSafety || (addLicGrade === 'engineer'));

    const track = trackArg || (typeof window !== 'undefined' && window.currentSpecTrack) || 'all';
    const civilSub = civilSubArg || (typeof window !== 'undefined' && window.currentCivilSubTrack) || 'nat_9';
    const comNeedReselect = (comVal === 'need_reselect');
    const safetyCertName = (safetyType === 'ind_safety')
      ? '산업안전기사'
      : (safetyType === 'both' ? '건설안전기사·산업안전기사' : '건설안전기사');

    // [v10.0 핵심 수정] 진로 트랙·세부 전형·목표 기관 판정 기준 단일화 및 compKey 미정의 오류 방지
    let compKey = targetKey || '';
    const civilSubToKeyMap = {
      nat_9: 'nat_9',
      loc_9: 'seoul_9',
      seoul_9: 'seoul_9',
      nat_7: 'molit_7',
      molit_7: 'molit_7',
      loc_7: 'loc_7',
      seoul_7: 'loc_7'
    };
    if (track === 'civil_service') {
      if (!['nat_9', 'seoul_9', 'molit_7', 'loc_7', 'seoul_7'].includes(compKey)) {
        compKey = civilSubToKeyMap[civilSub] || 'nat_9';
      }
    } else if (trackArg === 'construction' && !['const_major'].includes(compKey) && compKey) {
      compKey = 'const_major';
    } else if (trackArg === 'consulting' && !['design_major'].includes(compKey) && compKey) {
      compKey = 'design_major';
    } else if (trackArg === 'safety' && !['safety_major'].includes(compKey) && compKey) {
      compKey = 'safety_major';
    } else if (trackArg === 'public' && !['korail', 'ex_corp', 'lh_corp'].includes(compKey) && compKey) {
      compKey = 'korail';
    }
    targetKey = compKey;
    const expectedNoticeKey = (typeof window !== 'undefined' && typeof window.getNoticeVerificationKey === 'function')
      ? window.getNoticeVerificationKey(targetKey)
      : targetKey;
    const cutoffVerified = !!p.cutoffVerified && (!p.cutoffVerifiedTarget || p.cutoffVerifiedTarget === expectedNoticeKey);

    let isEligible = false;
    let hasBonus = false;
    let hasPref = false;
    let needsVerify = false;

    let tierBadgeText = '';
    let tierBadgeClass = '';
    let roundAvailabilityText = '⚪ 기업·기관별 채용공고 접수 일정 확인';
    let roundAvailabilityClass = 'bg-slate-700 text-slate-200 border border-slate-600';
    let statusSummaryText = '';
    let statusSummaryClass = '';

    let elBadgeText = '';
    let elBadgeClass = '';
    let elDescHtml = '';

    let cardPrefBadgeText = '';
    let cardPrefBadgeClass = '';
    let cardPrefDescText = '';

    let actBadgeText = '';
    let actDescText = '';
    let examDescText = '';

    const isPrivateCompany = (targetKey === 'const_major' || targetKey === 'design_major' || targetKey === 'safety_major');

    // [v10.0 Single Source of Truth] RECRUIT_RULES 연동 단일 채용 판정 기준
    const recruitRules = (typeof RECRUIT_RULES !== 'undefined') ? RECRUIT_RULES : ((typeof window !== 'undefined' && window.RECRUIT_RULES) ? window.RECRUIT_RULES : {});
    const rule = (typeof RECRUIT_RULES !== 'undefined' && RECRUIT_RULES[targetKey]) ? RECRUIT_RULES[targetKey] : (recruitRules[targetKey] || null);
    if (rule && rule.applicationStatusBadge) {
      roundAvailabilityText = rule.applicationStatusBadge;
      if (rule.applicationStatus === 'closed') {
        roundAvailabilityClass = 'bg-rose-500/20 text-rose-300 border border-rose-500/40';
      } else if (rule.applicationStatus === 'closed_in_progress') {
        roundAvailabilityClass = 'bg-amber-500/20 text-amber-300 border border-amber-500/40';
      } else if (rule.applicationStatus === 'upcoming_2027') {
        roundAvailabilityClass = 'bg-blue-500/20 text-blue-300 border border-blue-500/40';
      }
    }

    // -----------------------------------------------------------------------
    // COMPANY-SPECIFIC EVALUATION (When targetKey is selected)
    // -----------------------------------------------------------------------
        if (typeof window !== 'undefined' && typeof window.syncRecruitRulesToView === 'function') {
          window.syncRecruitRulesToView();
        }
        if (targetKey === 'ex_corp') {
      const exRule = rule || recruitRules.ex_corp || {};
      const exMandatoryLics = exRule.mandatoryLicenses || exRule.recognizedCivilEngineers || ['civil_eng'];
      const exLicLabel = formatLicenseListLabel(exMandatoryLics);
      const exLangLabel = (exRule.mandatoryLang && exRule.mandatoryLang.label) || 'TOEIC 700 · TEPS 264 · TOEIC Speaking IM2 · 영어 OPIc IM1 중 1개 이상';
      const hasLic = isProfileMatchingLicenseList(p, exMandatoryLics);
      // 한국도로공사 일반전형은 TOEIC 700 · TEPS 264 · TOEIC Speaking IM2 · 영어 OPIc IM1 중 하나를 모두 인정하므로 토익/대체어학 또는 스피킹 체크 시 충족
      const hasLang = Boolean(hasToeic || hasSpeaking);
      isEligible = hasLic && hasLang;
      const hasHistBonus = (selHistVal === 'lv1' || selHistVal === 'lv2');
      const hasSafetyBonus = (hasSafety || isRecognizedEng);
      hasBonus = hasHistBonus || hasSafetyBonus || hasCom1;
      needsVerify = (civilEngState === 'written' || civilEngState === 'final' || comNeedReselect || !cutoffVerified);

      roundAvailabilityText = exRule.applicationStatusBadge || '🔴 해당 회차 접수 마감 (2026 하반기 · 9월 22일 접수 마감)';
      roundAvailabilityClass = 'bg-rose-500/20 text-rose-300 border border-rose-500/40';

      if (isEligible) {
        if (cutoffVerified) {
          tierBadgeText = '🟢 내가 입력한 조건 일치 · 기준일(9.22 마감) 확인 완료';
          tierBadgeClass = 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40';
          statusSummaryText = `[조건 일치: 충족 / 회차 상태: 2026 하반기(9.22) 접수 마감] 입력하신 자격(${exLicLabel})과 어학(${hasToeic && hasSpeaking ? '공인어학+스피킹' : (hasSpeaking ? 'TOEIC Speaking IM2 / OPIc IM1+' : 'TOEIC 700 / TEPS 264+')})이 한국도로공사 5급 토목 요건과 일치하며 기준일 확인도 완료되었습니다. (※ 2026 하반기 공고[일반 16명·교통 8명]는 9월 22일 접수가 마감되었으므로 차기 공채 지원 시 활용하세요.)`;
          statusSummaryClass = 'text-xs text-emerald-400 font-medium mb-2';
          elBadgeText = '입력 조건 일치 · 기준일 확인 완료';
          elBadgeClass = 'bg-emerald-50 text-emerald-700 border-emerald-200';
        } else {
          tierBadgeText = '🟢 내가 입력한 조건 일치 · 🟡 기준일(9.22 마감) 추가 확인 필요';
          tierBadgeClass = 'bg-amber-500/20 text-amber-300 border border-amber-500/40';
          statusSummaryText = `[조건 일치: 충족 / 회차 상태: 2026 하반기(9.22) 접수 마감] 입력하신 자격(${exLicLabel})·어학(TOEIC 700·TEPS 264·TOEIC Speaking IM2·영어 OPIc IM1 중 택1) 종류는 일치하나, 공고 마감일(9.22) 기준 취득·유효기간 확인이 필요합니다.`;
          statusSummaryClass = 'text-xs text-amber-300 font-medium mb-2';
          elBadgeText = '입력 조건 일치 · 기준일 확인 필요';
          elBadgeClass = 'bg-amber-50 text-amber-700 border-amber-200';
        }
        elDescHtml = `<p class="text-ink-800 font-bold">[입력 조건 일치] ${exLicLabel} 및 일반전형 인정 어학(${exLangLabel}) 요건 일치를 확인했습니다.</p>` +
          `<p class="text-xs text-ink-600 mt-1">• <strong>내가 입력한 조건 일치 여부:</strong> 토목 5급 필수 자격(${exLicLabel}) 및 인정 어학(${hasSpeaking && !hasToeic ? '스피킹[토스 IM2 / OPIc IM1+] 인정 반영' : 'TOEIC 700 / TEPS 264 / 토스 IM2 / OPIc IM1+'}) 충족<br>` +
          `• <strong>해당 회차 실제 지원 가능 상태(🔴 접수 마감):</strong> 기본 참고 회차인 <strong>2026년 하반기 신입(5급) 공고(토목 일반 16명·교통 8명, <a href="https://www.korea.kr/archive/recruitInfoView.do?dataId=394067" target="_blank" rel="noopener noreferrer" class="text-brand-600 underline font-bold">하반기 공고 원문 ↗</a>)는 2026년 9월 22일 접수가 마감</strong>되었습니다. 공고상 자격·어학은 접수 마감일(9.22) 기준 최종 취득·유효 성적만 인정되므로(2026 정기 3회 기사 최종발표 12.18 09시는 마감일 이후), 차기 공채 접수 마감일 기준으로 대비하세요.</p>`;
      } else {
        tierBadgeText = '🟡 내가 입력한 조건 보완 필요';
        tierBadgeClass = 'bg-amber-500/20 text-amber-300 border border-amber-500/40';
        statusSummaryText = `[조건 일치: 보완 필요 / 회차 상태: 2026 하반기(9.22) 접수 마감] ${exRule.name || '한국도로공사'} 5급 토목 지원 필수조건(${exLicLabel} 필수 및 ${exLangLabel}) 보완이 필요합니다.`;
        statusSummaryClass = 'text-xs text-amber-300 font-medium mb-2';
        elBadgeText = '지원 필수조건 보완 필요';
        elBadgeClass = 'bg-amber-50 text-amber-700 border-amber-200';
        const missing = [];
        if (!hasLic) {
          if (civilEngState === 'final' || civilEngState === 'written') {
            missing.push(`${exLicLabel}(공고 접수 마감일 기준 최종합격 필수 — 2026 정기 3회 최종발표[12.18 09시]는 하반기 마감일[9.22] 이후이므로 차기 공채 대비)`);
          } else {
            missing.push(`${exLicLabel}(접수 마감일 기준 취득 필수)`);
          }
        }
        if (!hasLang) missing.push(`공인어학(${exLangLabel})`);
        elDescHtml = `<p class="text-ink-800 font-bold">${missing.join(' 및 ')} 확보가 필요합니다.</p><p class="text-xs text-ink-500 mt-1">${exRule.name || '한국도로공사'} 2026년 하반기 공고(9월 22일 접수 마감 · 토목 일반 16명, 교통 8명) 기준, 접수 마감일까지 최종 취득한 ${exLicLabel}와 일반전형 어학(TOEIC 700 · TEPS 264 · TOEIC Speaking IM2 · 영어 OPIc IM1 중 택1)이 필수입니다 (<a href="https://www.korea.kr/archive/recruitInfoView.do?dataId=394067" target="_blank" rel="noopener noreferrer" class="text-brand-600 underline font-bold">하반기 공고 및 붙임 ↗</a>).</p>`;
      }

      if (hasBonus) {
        if (hasHistBonus && hasSafetyBonus) {
          cardPrefBadgeText = '필기전형 부가가점 확인 (서류는 적부)';
          cardPrefBadgeClass = 'bg-purple-50 text-purple-700 border-purple-200';
          cardPrefDescText = '한국도로공사 서류전형은 적격자 전원 필기 응시(적부)이며, 보유하신 자격(한국사·직무 관련 자격 등)의 필기전형(직업기초+직무수행) 부가가점 적용 여부 및 배점은 하반기 공고 붙임 기준표를 확인하세요.';
        } else if (hasHistBonus) {
          cardPrefBadgeText = '필기전형 부가가점 확인 (한국사)';
          cardPrefBadgeClass = 'bg-purple-50 text-purple-700 border-purple-200';
          cardPrefDescText = '한국도로공사 서류전형은 적부 심사(적격자 전원 필기 응시)이며, 한국사능력검정시험 등 자격의 필기전형 부가가점 적용 여부·배점은 하반기 공고 붙임을 확인하세요.';
        } else {
          cardPrefBadgeText = '필기전형 부가가점 확인 (자격 붙임 대조)';
          cardPrefBadgeClass = 'bg-purple-50 text-purple-700 border-purple-200';
          cardPrefDescText = '한국도로공사 서류전형은 적부 심사(적격자 전원 필기 응시)이며, 보유하신 직무·IT 자격의 필기전형 부가가점 적용 여부·배점은 하반기 공고 붙임을 확인하세요.';
        }
        if (comNeedReselect) {
          cardPrefDescText += ' (※ 기존 IT 자격 보유 기록이 있습니다. 컴활 1급 / 사무자동화산업기사 중 보유 자격을 다시 선택해 주세요.)';
        }
      } else if (comNeedReselect) {
        cardPrefBadgeText = 'IT 자격 종목 재선택 필요';
        cardPrefBadgeClass = 'bg-amber-50 text-amber-700 border-amber-200';
        cardPrefDescText = '기존 IT 자격 보유 기록이 있습니다. 컴활 1급 / 사무자동화산업기사 중 보유 자격을 다시 선택해 주세요.';
      } else {
        cardPrefBadgeText = '서류 적부 · 필기 부가가점 붙임 확인';
        cardPrefBadgeClass = 'bg-ink-100 text-ink-600 border-ink-200';
        cardPrefDescText = '한국도로공사 서류전형은 필수 자격(토목기사 + TOEIC 700·TEPS 264·토스 IM2·OPIc IM1 중 택1) 적격자 전원 통과(적부) 방식이며, 필기전형 부가가점 대상 자격 및 배점은 공고 붙임을 확인하세요.';
      }

      actBadgeText = '서류 적부 · 차기 공채 필기(일반/교통) 대비';
      actDescText = '2026년 하반기 공고(토목 일반 16명·교통 8명)는 9월 22일 접수가 마감되었습니다. 필수 요건(토목기사 + 인정 어학 4종 중 택1) 충족 시 서류 적격자 전원 필기 응시가 가능하므로 차기 공채를 겨냥해 NCS와 전공 필기에 집중하세요.';
      examDescText = '한국도로공사 5급 토목(일반 16명·교통 8명): NCS 직업기초능력평가 + 직무수행능력평가(토목 전공) + 필기 부가가점(하반기 공고 붙임 참조)';

      return {
        isEligible,
        hasBonus,
        hasPref,
        needsVerify,
        tierBadgeText,
        tierBadgeClass,
        roundAvailabilityText,
        roundAvailabilityClass,
        statusSummaryText,
        statusSummaryClass,
        elBadgeText,
        elBadgeClass,
        elDescHtml,
        cardPrefBadgeText,
        cardPrefBadgeClass,
        cardPrefDescText,
        actBadgeText,
        actDescText,
        examDescText
      };
    }


    // [v13.7] 코레일 토목 일반 — 필수 자격이 없고 서류 점수(어학 40 + 자격증 60)로 10배수 선발
    if (targetKey === 'korail') {
      const krRule = rule || recruitRules.korail || {};
      const hasRail = (addLicVal === 'eng_rail');
      const hasAnyEng = hasCivilEng || hasSafety || addLicGrade === 'engineer';
      const hasAnyLic = hasAnyEng || addLicGrade === 'industrial' || selHistVal !== 'none' || hasCom;
      const hasLang = hasToeic || hasSpeaking;
      isEligible = true;
      hasBonus = hasAnyLic || hasLang;
      needsVerify = true;
      roundAvailabilityText = krRule.applicationStatusBadge || '🔵 2027 상반기 공고 예정';
      roundAvailabilityClass = 'bg-blue-500/20 text-blue-300 border border-blue-500/40';
      const lack = [];
      if (!hasLang) lack.push('어학(40점)');
      if (!hasAnyEng) lack.push('기사 자격증(60점 중 일부)');
      tierBadgeText = lack.length ? '🟡 지원 가능 · 서류 점수 보완 필요' : '🟢 지원 가능 · 서류 점수 항목 보유';
      tierBadgeClass = lack.length ? 'bg-amber-500/20 text-amber-300 border border-amber-500/40' : 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40';
      statusSummaryText = lack.length
        ? `코레일 토목 일반은 필수 자격 없이 지원할 수 있지만, 2027 상반기부터 서류 점수로 10배수만 뽑습니다. 아직 비어 있는 항목: ${lack.join(', ')}`
        : '코레일 토목 일반은 필수 자격 없이 지원할 수 있고, 서류 점수에 들어가는 어학과 기사 자격증을 모두 갖췄습니다. 어학 점수를 올리고 자격증 조합을 채우면 더 유리합니다.';
      statusSummaryClass = lack.length ? 'text-xs text-amber-300 font-medium mb-2' : 'text-xs text-emerald-400 font-medium mb-2';
      elBadgeText = '필수 자격 없음 · 서류 10배수 경쟁';
      elBadgeClass = lack.length ? 'bg-amber-50 text-amber-700 border-amber-200' : 'bg-emerald-50 text-emerald-700 border-emerald-200';
      elDescHtml = '<p class="text-ink-800 font-bold">2027 상반기부터 어학 40점 + 자격증 60점으로 10배수 이내를 뽑습니다 (토목 일반).</p>' +
        '<p class="text-xs text-ink-600 mt-1">• <strong>어학 40점:</strong> TOEIC 850점 이상이면 만점, 그 아래는 점수 ÷ 850 × 40입니다. 예: 700점은 약 32.9점, 800점은 약 37.6점.<br>' +
        '• <strong>자격증 60점:</strong> 원점수 20점(일반 자격증 최대 3개 12점 + 철도 직무 자격증 최대 2개 8점)에 3을 곱합니다.<br>' +
        `• <strong>아직 확정 전:</strong> 사전예고 내용이라 2027년 공고에서 바뀔 수 있습니다. <a href="${krRule.source?.url || ''}" target="_blank" rel="noopener noreferrer" class="text-brand-600 underline font-bold">코레일 사전예고 ↗</a></p>`;
      const got = [];
      if (hasCivilEng) got.push('토목기사');
      if (hasSafety) got.push(safetyCertName);
      if (hasRail) got.push('철도토목기사(철도 직무 자격증)');
      else if (addLicGrade === 'engineer' || addLicGrade === 'industrial') got.push('추가 직무자격');
      if (selHistVal !== 'none') got.push('한국사'); 
      if (hasCom) got.push('컴활');
      cardPrefBadgeText = got.length ? '서류 자격증 점수 후보 보유' : '자격증 점수 0점';
      cardPrefBadgeClass = got.length ? 'bg-purple-50 text-purple-700 border-purple-200' : 'bg-amber-50 text-amber-700 border-amber-200';
      cardPrefDescText = (got.length ? `점수에 넣을 수 있는 자격증: ${got.join(', ')}. ` : '') +
        '일반 자격증은 공통직무(한국사·컴활 등) 1개, 안전 1개, 토목 직무 2개 중에서 최대 3개만 반영됩니다. 한국사와 컴활을 둘 다 따도 공통직무는 1개만 들어갑니다. 철도토목기사는 철도 직무 점수(최대 8점)로 따로 들어갑니다. (2026 상반기 가점 기준)';
      actBadgeText = !hasLang ? '토익 850점 목표로 어학 성적 만들기' : (!hasCivilEng ? '토목기사 취득으로 자격증 점수 확보' : (!hasRail ? '철도토목기사로 철도 직무 점수 채우기' : '토목일반·철도법령 필기 대비'));
      actDescText = !hasLang
        ? '토목은 어학이 서류 100점 중 40점입니다. 850점을 넘는 점수는 더 반영되지 않으니 850점을 목표로 잡고, 유효기간 2년을 확인하세요.'
        : (!hasCivilEng
            ? '자격증이 서류 100점 중 60점입니다. 기사 자격증이 산업기사·기능사보다 원점수가 높습니다.'
            : (!hasRail
                ? '일반 자격증과 별도로 철도 직무 자격증에 원점수 8점(환산 24점)이 있습니다. 철도토목기사·철도토목산업기사가 여기에 들어갑니다.'
                : '서류 점수 항목을 갖췄습니다. 필기 70문항(NCS 30·토목일반 30·철도법령 10)과 실기(레일 절손 시 응급조치)를 준비하세요.'));
      examDescText = '코레일 토목 일반(2026 상반기 기준): 필기 70분 — NCS 30문항 + 토목일반 30문항(측량학·토질역학·응용역학·토목시공학·철근콘크리트) + 철도법령 10문항 → 실기 → 면접. 최종은 필기 50%·실기 25%·면접 25%.';
      return { isEligible, hasBonus, hasPref, needsVerify, tierBadgeText, tierBadgeClass, roundAvailabilityText, roundAvailabilityClass, statusSummaryText, statusSummaryClass, elBadgeText, elBadgeClass, elDescHtml, cardPrefBadgeText, cardPrefBadgeClass, cardPrefDescText, actBadgeText, actDescText, examDescText };
    }

    if (targetKey === 'lh_corp') {
      // [v10.0 LH 판정 정밀화 - 접수 마감(9.29 17시)과 자격·어학 인정 기준(9.28까지) 분리 및 '접수 마감' 상태 표시]
      const lhRule = rule || recruitRules.lh_corp || {};
      const lhRecLics = lhRule.recognizedCivilEngineers || ['civil_eng', 'const_safety', 'eng_con', 'eng_mat', 'eng_sur', 'eng_rail', 'eng_ocean', 'eng_cadastre', 'eng_geol'];
      const lhRecLabel = formatLicenseListLabel(lhRecLics);
      const isDynamicLhEligible = isProfileMatchingLicenseList(p, lhRecLics);
      isEligible = (p.hasLhCivilEng !== undefined) ? p.hasLhCivilEng : isDynamicLhEligible;
      const hasHistBonus = (selHistVal === 'lv1' || selHistVal === 'lv2'); // 2급 이상 만점 배점
      const hasComBonus = hasCom; // 컴활 1급, 2급 모두 IT 가점 반영
      hasBonus = hasHistBonus || hasComBonus;
      needsVerify = (hasPeCivil || civilEngState === 'written' || civilEngState === 'final' || addLicGrade === 'other' || addLicGrade === 'need_reselect' || comNeedReselect || !cutoffVerified);

      roundAvailabilityText = lhRule.applicationStatusBadge || '🔴 해당 회차 접수 마감 (2026.09.29 17시 마감 · 공고상 최종발표 12.17)';
      roundAvailabilityClass = 'bg-amber-500/20 text-amber-300 border border-amber-500/40';

      if (hasPeCivil) {
        tierBadgeText = '🟣 기술사 별도 우대전형 · 공고 원문(12·18·19쪽) 직접 확인 필요';
        tierBadgeClass = 'bg-amber-500/20 text-amber-300 border border-amber-500/40';
        statusSummaryText = '[조건 일치: 기술사 별도 우대 확인 / 회차 상태: 접수 마감] 일반 기사(서류 30배수 정량평가)와 전형·우대 기준이 다릅니다. LH 공식 공고(12·18·19쪽)에서 인정 기술사 종목 해당 여부 및 인정기준일(2026.09.28까지)을 직접 확인하세요.';
        statusSummaryClass = 'text-xs text-amber-300 font-medium mb-2';
        elBadgeText = '기술사 별도 우대전형 원문 확인';
        elBadgeClass = 'bg-amber-50 text-amber-700 border-amber-200';
        elDescHtml = '<p class="text-ink-800 font-bold">[별도 우대전형 원문 확인] 기술사는 일반 기사(서류 30배수 정량평가)와 전형·우대 조건이 다릅니다.</p>' +
          '<p class="text-xs text-ink-600 mt-1">• <strong>인정 기술사 종목 및 별도 우대(공고 12·18·19쪽):</strong> 인정 기술사 보유자는 일반 기사 기준(서류 어학 70점+자격증 30점 30배수 선발)이 아닌 <strong>서류전형 면제 및 필기·면접전형 가점 등 별도 우대 조건</strong>이 적용됩니다.<br>' +
          '• <strong>해당 회차 상태(🔴 접수 마감):</strong> 2026 하반기 공고(토목 전국 22명·수도권 22명)는 <strong>9월 29일 17시 접수 마감(자격·어학 인정 기준은 9월 28일까지)</strong>된 회차입니다(공고상 최종합격 발표일 12월 17일).</p>';
        cardPrefBadgeText = '기술사 별도 우대조건 (공고 12·18·19쪽 확인)';
        cardPrefBadgeClass = 'bg-purple-50 text-purple-700 border-purple-200';
        cardPrefDescText = '기술사 보유자는 일반 기사(서류 30배수 정량평가) 기준을 그대로 적용하지 않으며, LH 공식 공고문 12·18·19쪽의 인정 기술사 종목 및 별도 우대사항(서류 면제·필기/면접 가점 조건)을 직접 확인해야 합니다.';
        actBadgeText = '공고 12·18·19쪽 기술사 우대 확인';
        actDescText = 'LH 채용공고 원문(12·18·19쪽)에서 보유 기술사 종목의 인정 여부와 서류 면제·필기/면접 가점 적용 조건을 먼저 대조하세요.';
        examDescText = '한국토지주택공사(LH) 기술사 우대 조건(공고 12·18·19쪽: 서류전형 면제 및 필기·면접 가점 요건) 원문 대조 및 직무전공·NCS 대비 (최종합격 발표 공고상 12.17).';

        return {
          isEligible,
          hasBonus,
          hasPref,
          needsVerify,
          tierBadgeText,
          tierBadgeClass,
          roundAvailabilityText,
          roundAvailabilityClass,
          statusSummaryText,
          statusSummaryClass,
          elBadgeText,
          elBadgeClass,
          elDescHtml,
          cardPrefBadgeText,
          cardPrefBadgeClass,
          cardPrefDescText,
          actBadgeText,
          actDescText,
          examDescText
        };
      }

      if (isEligible) {
        if (cutoffVerified) {
          tierBadgeText = '🟢 내가 입력한 조건 일치 · 인정기준일(9.28까지) 확인 완료';
          tierBadgeClass = 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40';
          statusSummaryText = '[조건 일치: 충족 / 회차 상태: 접수 마감] LH 도시조성·토목(전국 22명·수도권 22명) 지원필수 자격(기사 9종) 종류 일치 및 인정기준일(2026.09.28까지, 접수마감 9.29 17시와 분리) 확인 완료 상태입니다! (공고상 최종합격 발표일 12월 17일)';
          statusSummaryClass = 'text-xs text-emerald-400 font-medium mb-2';
          elBadgeText = '입력 조건 일치 · 기준일 확인 완료';
          elBadgeClass = 'bg-emerald-50 text-emerald-700 border-emerald-200';
        } else {
          tierBadgeText = '🟢 내가 입력한 조건 일치 · 🟡 인정기준일(9.28까지) 추가 확인 필요';
          tierBadgeClass = 'bg-amber-500/20 text-amber-300 border border-amber-500/40';
          statusSummaryText = '[조건 일치: 충족 / 회차 상태: 접수 마감] LH 토목 직무 인정 자격(기사 9종) 종류는 일치하나, 자격·어학 인정기준일(2026.09.28까지, 접수마감 9.29 17시와 분리) 충족 여부는 추가 확인이 필요합니다.';
          statusSummaryClass = 'text-xs text-amber-300 font-medium mb-2';
          elBadgeText = '입력 조건 일치 · 기준일 확인 필요';
          elBadgeClass = 'bg-amber-50 text-amber-700 border-amber-200';
        }
        elDescHtml = '<p class="text-ink-800 font-bold">[입력 조건 일치] LH 도시조성·토목(전국 22명·수도권 22명) 인정 자격(기사 9종) 종류 일치를 확인했습니다.</p>' +
          `<p class="text-xs text-ink-600 mt-1">• <strong>자격·어학 인정 기준(9월 28일까지) vs 접수 마감(9월 29일 17시) 분리(${cutoffVerified ? '사용자 확인 완료' : '🟡 추가 확인 필요'}):</strong> 자격증은 <strong>2026년 9월 28일까지</strong> 최종 합격 발표된 자격에 한하며, 어학(서류 70점 배점 — <strong>565점은 환산 기준이며 미제출 시에도 기본 28점 부여</strong>) 역시 <strong>9월 28일까지</strong> 발표되고 최종합격 발표일(<strong>공고상 12월 17일</strong>)까지 유효(또는 사전등록)해야 합니다.<br>` +
          `• <strong>해당 회차 실제 지원 가능 상태(🔴 접수 마감):</strong> 본 하반기 공고는 9월 29일 17시 접수가 마감되어 지금은 지원할 수 없습니다 (<a href="https://www.lh.or.kr/boardDownload.es?bid=0053&list_no=734050&seq=1" target="_blank" rel="noopener noreferrer" class="text-brand-600 underline font-bold">LH 하반기 5급 공고문 ↗</a>).</p>`;
      } else if (hasIndSafety && !hasCivilEng && !hasConstSafety && addLicGrade !== 'engineer') {
        tierBadgeText = '🟡 내가 입력한 조건 보완 필요 (산업안전 불인정)';
        tierBadgeClass = 'bg-amber-500/20 text-amber-300 border border-amber-500/40';
        statusSummaryText = '[조건 일치: 보완 필요 / 회차 상태: 접수 마감] 산업안전기사는 2026년 LH 토목 직무 인정 자격증 목록(기사 9종 및 관련 기술사)에 해당하지 않습니다.';
        statusSummaryClass = 'text-xs text-amber-300 font-medium mb-2';
        elBadgeText = '토목 직무 인정자격 필요';
        elBadgeClass = 'bg-amber-50 text-amber-700 border-amber-200';
        elDescHtml = '<p class="text-ink-800 font-bold">산업안전기사는 LH 도시조성·토목 직무 지원필수 인정 자격 목록에 포함되지 않습니다.</p><p class="text-xs text-ink-500 mt-1">2026년 하반기 LH 공식 공고(12쪽, 토목 전국 22명·수도권 22명)에서는 <strong>토목기사, 건설안전기사, 콘크리트기사, 건설재료시험기사, 측량및지형공간정보기사, 철도토목기사, 해양공학기사, 지적기사, 응용지질기사 및 관련 기술사</strong>(인정기준일 9월 28일까지 취득)를 인정합니다.</p>';
      } else if (addLicGrade === 'industrial') {
        tierBadgeText = '🟡 내가 입력한 조건 보완 필요 (기사 이상 취득 필요)';
        tierBadgeClass = 'bg-amber-500/20 text-amber-300 border border-amber-500/40';
        statusSummaryText = '[조건 일치: 보완 필요 / 회차 상태: 접수 마감] 한국토지주택공사(LH) 5급 일반공채는 직무 관련 기사(9종) 또는 기술사 자격증이 지원 필수조건입니다 (산업기사는 단독 요건 불충족).';
        statusSummaryClass = 'text-xs text-amber-300 font-medium mb-2';
        elBadgeText = '기사 이상 자격 확보 필요';
        elBadgeClass = 'bg-amber-50 text-amber-700 border-amber-200';
        elDescHtml = '<p class="text-ink-800 font-bold">지원 직무 관련 기사(9종) 또는 기술사 자격증이 필요합니다.</p><p class="text-xs text-ink-500 mt-1">LH 5급 일반공채(도시조성·토목, 전국 22명·수도권 22명)는 기사 이상 자격증(인정기준일 9월 28일까지 취득)이 지원 필수조건이며, 산업기사는 단독 충족하지 못합니다 (공고문 12쪽).</p>';
      } else if (addLicGrade === 'other') {
        tierBadgeText = '🟡 추가 확인 필요 (기타 자격 종목 미확인)';
        tierBadgeClass = 'bg-amber-500/20 text-amber-300 border border-amber-500/40';
        statusSummaryText = '보유 중인 기타 직무자격은 도구에서 자동 판정하지 않는 종목이므로, LH 공식 공고(12쪽)의 필수 인정 자격(기사 9종·관련 기술사) 해당 여부를 추가 확인해야 합니다.';
        statusSummaryClass = 'text-xs text-amber-300 font-medium mb-2';
        elBadgeText = '추가 확인 필요 (종목 미확인)';
        elBadgeClass = 'bg-amber-50 text-amber-700 border-amber-200';
        elDescHtml = '<p class="text-ink-800 font-bold">기타 전공 자격 — 공식 공고(12쪽) 인정 목록 대조가 필요합니다.</p><p class="text-xs text-ink-500 mt-1">LH 도시조성·토목 지원 필수 인정 자격(기사 9종 및 관련 기술사, 인정기준일 2026년 9월 28일까지)에 부합하는지 공고 원문(12쪽)을 확인하세요.</p>';
      } else if (addLicGrade === 'need_reselect') {
        tierBadgeText = '🟡 추가 확인 필요 (종목 재선택 필요)';
        tierBadgeClass = 'bg-amber-500/20 text-amber-300 border border-amber-500/40';
        statusSummaryText = '추가 직무자격의 종목을 다시 선택해 주셔야 LH 인정 여부를 판정할 수 있습니다.';
        statusSummaryClass = 'text-xs text-amber-300 font-medium mb-2';
        elBadgeText = '종목 재확인 필요';
        elBadgeClass = 'bg-amber-50 text-amber-700 border-amber-200';
        elDescHtml = '<p class="text-ink-800 font-bold">추가 직무자격 종목 확인이 필요합니다.</p><p class="text-xs text-ink-500 mt-1">이전 버전 자격 기록이 감지되었습니다. 상단 드롭다운에서 정확한 종목(기사 9종 또는 기술사 등)을 다시 선택해 주세요.</p>';
      } else if (civilEngState === 'final') {
        tierBadgeText = '🟡 인정기준일(9.28까지) 미충족 · 차기 공채 대비';
        tierBadgeClass = 'bg-amber-500/20 text-amber-300 border border-amber-500/40';
        statusSummaryText = '토목기사 실기 결과 대기 중입니다. 2026 정기 3회 최종합격 발표(12월 18일 09시)는 LH 하반기 자격 인정기준일(2026.09.28까지, 접수마감 9.29 17시) 이후이므로 차기 공채 지원 자격으로 활용하세요.';
        statusSummaryClass = 'text-xs text-amber-300 font-medium mb-2';
        elBadgeText = '실기 결과 대기 (인정일 9.28 대조)';
        elBadgeClass = 'bg-amber-50 text-amber-700 border-amber-200';
        elDescHtml = '<p class="text-ink-800 font-bold">토목기사 실기 합격 발표를 기다리는 상태입니다.</p><p class="text-xs text-ink-500 mt-1">공식 공고(12쪽) 기준 <strong>2026년 9월 28일까지</strong> 최종 합격이 발표되어야 하반기 지원 필수 자격으로 인정됩니다 (접수 마감 9월 29일 17시와 분리 · 2026 정기 3회 최종발표[12월 18일 09시]는 하반기 인정일 이후이므로 2027년 공채 대비).</p>';
      } else {
        tierBadgeText = '🟡 내가 입력한 조건 보완 필요';
        tierBadgeClass = 'bg-amber-500/20 text-amber-300 border border-amber-500/40';
        statusSummaryText = '[조건 일치: 보완 필요 / 회차 상태: 접수 마감] 한국토지주택공사(LH) 지원 필수조건인 토목 직무 인정 기사(9종) 또는 관련 기술사 자격증 확보가 필요합니다.';
        statusSummaryClass = 'text-xs text-amber-300 font-medium mb-2';
        elBadgeText = '지원 필수조건 보완 필요';
        elBadgeClass = 'bg-amber-50 text-amber-700 border-amber-200';
        elDescHtml = '<p class="text-ink-800 font-bold">LH 도시조성·토목 직무 인정 자격(기사 9종 또는 관련 기술사) 취득이 필요합니다.</p><p class="text-xs text-ink-500 mt-1">공식 공고(12쪽, 토목 전국 22명·수도권 22명 · 접수마감 9.29 17시 · 인정기준 9.28까지) 기준 기사 9종 및 관련 기술사를 인정하며, 어학 565점은 서류 배점(70점)의 환산 기준이고 미제출 시에도 기본 28점이 부여됩니다.</p>';
      }

      if (hasBonus) {
        cardPrefBadgeText = '서류 평가항목 배점·가점 반영';
        cardPrefBadgeClass = 'bg-purple-50 text-purple-700 border-purple-200';
        const bonusItems = [];
        if (hasHistBonus) bonusItems.push('한국사 2급 이상(배점 만점)');
        if (hasCom2) bonusItems.push('컴활 2급(IT 배점 인정)');
        if (hasCom1) bonusItems.push('컴활 1급(IT 배점 인정)');
        cardPrefDescText = '[서류 평가항목(어학 70점[565점 환산 기준·미제출 시 기본 28점] + 자격증 30점)] ' + bonusItems.join(', ') + ' 보유로 서류전형 정량 평가(30배수, 9.28까지 발표분) 배점/가점 대상입니다.' + (comNeedReselect ? ' (※ 기존 IT 자격 기록은 컴활 1급/사무자동화 중 다시 선택해 주세요.)' : '');
      } else if (comNeedReselect) {
        cardPrefBadgeText = 'IT 자격 종목 재선택 필요';
        cardPrefBadgeClass = 'bg-amber-50 text-amber-700 border-amber-200';
        cardPrefDescText = '기존 IT 자격 보유 기록이 있습니다. 컴활 1급 / 사무자동화산업기사 중 보유 자격을 다시 선택해 주세요.';
      } else {
        cardPrefBadgeText = '서류 평가항목 배점 추가 가능';
        cardPrefBadgeClass = 'bg-ink-100 text-ink-600 border-ink-200';
        cardPrefDescText = '[서류 평가항목] 공인어학(70점 배점 — 어학 565점은 서류 배점의 환산 기준이고, 미제출·565점 미만 시에도 기본 28점 부여) 외에 한국사 2급 이상(만점 배점) 또는 컴퓨터활용능력(1·2급 IT배점, 모두 9월 28일까지 발표분) 취득 시 서류 점수를 높일 수 있습니다.';
      }

      actBadgeText = isEligible ? '차기 공채 NCS·전공 준비' : (civilEngState === 'final' ? '12.18 기사 발표 확인 및 차기 공채 준비' : '기사 자격증 최종 취득 우선');
      actDescText = isEligible
        ? '2026 하반기 공고(토목 전국 22명·수도권 22명)는 9월 29일 17시에 접수가 끝난 회차입니다(공고상 최종합격 발표일 12월 17일). 2027년 공고를 겨냥해 직무전공시험(토목 6과목)과 NCS를 준비하세요.'
        : (civilEngState === 'final'
            ? '2026 정기 3회 토목기사 최종합격 발표일(12월 18일 09시)은 LH 하반기 자격 인정기준일(9월 28일까지) 이후이므로, 자격 취득 후 차기 공채 지원이 가능합니다.'
            : '자격증 취득 전이라도 필기시험 과목이 토목기사와 유사하므로 필기 병행 학습 일정을 수립하세요.');
      examDescText = '한국토지주택공사(LH) 5급 토목(전국 22명·수도권 22명, 공고상 최종발표 12.17): 직무지식평가(전공 6과목) + NCS 직업기초능력평가.';

    } else if (targetKey === 'seoul_9') {
      // [v10.0 서울시·지방직 9급: 2027년 개편(한능검 심화 3급+ 대체, 나머지 4과목 각 25문항 총 100문항·110분) 반영]
      const s9Rule = rule || recruitRules.seoul_9 || {};
      const engRate9 = s9Rule.statutoryBonuses?.engineer?.rate ?? 5;
      const indRate9 = s9Rule.statutoryBonuses?.industrial?.rate ?? 5;
      const hasEngBonus = hasCivilEng || isRecognizedEng;
      const hasIndBonus = isRecognizedInd;
      const hasHist3 = (selHistVal === 'lv1' || selHistVal === 'lv2' || selHistVal === 'lv3');
      hasBonus = hasEngBonus || hasIndBonus;
      isEligible = hasHist3;
      hasPref = false;

      roundAvailabilityText = s9Rule.applicationStatusBadge || '🔵 2027 개편 확정 (한능검 3급+ 대체 · 지자체별 공고 예정)';
      roundAvailabilityClass = 'bg-blue-500/20 text-blue-300 border border-blue-500/40';

      const s9LawLinkHtml = '<p class="text-xs text-ink-600 mt-1.5 pt-1.5 border-t border-ink-200/60">• <strong>2027년 9급 개편 및 한능검 일정:</strong> 국가·지방직 9급 모두 한국사가 <strong>한능검 심화 3급 이상</strong>으로 대체되고, 나머지 4과목(국어·영어·응용역학개론·토목설계)이 <strong>각 25문항, 총 100문항·110분</strong>으로 바뀝니다 (2027 제82회 심화 2.13[정기접수 1.12~1.19] · <a href="https://www.mpm.go.kr/mpm/comm/policyPR/mpmFocus/?boardId=bbs_0000000000000127&cntId=191&mode=view" target="_blank" rel="noopener noreferrer" class="text-brand-600 hover:underline font-bold">[9급 시험 개편안] ↗</a> · <a href="https://www.law.go.kr/lsLinkCommonInfo.do?lsJoLnkSeq=1019351471" target="_blank" rel="noopener noreferrer" class="text-brand-600 hover:underline font-bold">[지방공무원 임용령 제50조의3] ↗</a>).</p>';
      if (hasHist3 && hasEngBonus) {
        tierBadgeText = `🟢 2027 응시요건(한능검 3급+) 일치 · 법정 가산점 확보 ${engRate9}%`;
        tierBadgeClass = 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40';
        statusSummaryText = `2027년 지방직 9급 한국사 대체 요건(한능검 심화 3급 이상)과 법정 직렬 가산점(기사 ${engRate9}%)을 모두 확보하셨습니다!`;
        statusSummaryClass = 'text-xs text-emerald-400 font-medium mb-2';
        elBadgeText = `한능검 3급+ 충족 · 가산점 ${engRate9}%`;
        elBadgeClass = 'bg-emerald-50 text-emerald-700 border-emerald-200';
        elDescHtml = `<p class="text-ink-800 font-bold">2027년 9급 한능검 심화 3급+ 요건 충족 및 기사 ${engRate9}% 가산점 대상입니다.</p><p class="text-xs text-ink-500 mt-1">2027년 지방직 9급 개편(4과목 각 25문항, 총 100문항·110분) 각 과목 만점의 ${engRate9}% 가산점이 부여됩니다.</p>` + s9LawLinkHtml;
      } else if (hasHist3 && hasIndBonus) {
        tierBadgeText = `🟢 2027 응시요건(한능검 3급+) 일치 · 법정 가산점 확보 ${indRate9}%`;
        tierBadgeClass = 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40';
        statusSummaryText = `2027년 지방직 9급 한국사 대체 요건(한능검 심화 3급 이상)과 법정 직렬 가산점(산업기사 ${indRate9}%)을 모두 확보하셨습니다!`;
        statusSummaryClass = 'text-xs text-emerald-400 font-medium mb-2';
        elBadgeText = `한능검 3급+ 충족 · 가산점 ${indRate9}%`;
        elBadgeClass = 'bg-emerald-50 text-emerald-700 border-emerald-200';
        elDescHtml = `<p class="text-ink-800 font-bold">2027년 9급 한능검 심화 3급+ 요건 충족 및 산업기사 ${indRate9}% 가산점 대상입니다.</p><p class="text-xs text-ink-500 mt-1">지방공무원 임용시험령 기준 9급 토목직은 인정 산업기사 보유 시 <strong>과목별 만점의 ${indRate9}%</strong> 가산점을 받습니다.</p>` + s9LawLinkHtml;
      } else if (!hasHist3) {
        tierBadgeText = hasBonus ? `🟡 2027 한능검(심화 3급+) 확보 필요 · 가산점 ${engRate9}% 보유` : '🟡 2027 한능검(심화 3급+) 및 가산점(5%) 확보 필요';
        tierBadgeClass = 'bg-amber-500/20 text-amber-300 border border-amber-500/40';
        statusSummaryText = '2027년 국가·지방직 9급부터 한국사 과목이 한능검 심화 3급 이상으로 대체됩니다. 제82회(2027.02.13, 정기접수 1.12~1.19) 시험으로 한능검 3급 이상을 먼저 확보하세요.';
        statusSummaryClass = 'text-xs text-amber-300 font-medium mb-2';
        elBadgeText = '2027 한능검 3급+ 확보 필요';
        elBadgeClass = 'bg-amber-50 text-amber-700 border-amber-200';
        elDescHtml = `<p class="text-ink-800 font-bold">2027년 9급 응시를 위해 한능검 심화 3급 이상 취득이 필요합니다 (${hasBonus ? '기사/산업기사 5% 가산점은 확보됨' : '기사/산업기사 가산점 0%'}).</p><p class="text-xs text-ink-500 mt-1">2027년 제82회 심화(2월 13일 시행, 정기접수 1월 12일~19일)에서 3급 이상을 취득하세요.</p>` + s9LawLinkHtml;
      } else {
        tierBadgeText = '🟢 2027 한능검(3급+) 충족 · 🟡 가산점 미보유 (0%)';
        tierBadgeClass = 'bg-amber-500/20 text-amber-300 border border-amber-500/40';
        statusSummaryText = '2027년 9급 한능검 심화 3급 이상 요건은 충족했으나, 합격선 돌파를 위해 법정 직렬 가산점(산업기사·기사 5%) 확보가 중요합니다.';
        statusSummaryClass = 'text-xs text-amber-300 font-medium mb-2';
        elBadgeText = '한능검 충족 · 가산점 미보유 (0%)';
        elBadgeClass = 'bg-amber-50 text-amber-700 border-amber-200';
        elDescHtml = '<p class="text-ink-800 font-bold">한능검 심화 3급+ 보유 / 가산점 자격증 미보유 상태입니다.</p><p class="text-xs text-ink-500 mt-1">토목산업기사 또는 토목기사 취득 시 4과목(각 25문항) 과목별 만점의 5% 가산점을 받습니다.</p>' + s9LawLinkHtml;
      }

      cardPrefBadgeText = '우대조건 없음 (필기 선발)';
      cardPrefBadgeClass = 'bg-ink-700 text-slate-300 border border-ink-600';
      cardPrefDescText = '2027년 공무원 9급 공채는 한능검 심화 3급 이상 대체 + 필기 4과목(국어·영어·응용역학개론·토목설계 각 25문항, 총 100문항·110분) + 법정 가산점(5%) 합산 후 면접시험으로 최종합격자가 결정됩니다.';

      actBadgeText = (hasHist3 && hasBonus) ? '4과목(각 25문항·110분) 기출 회독 & 면접 준비' : (!hasHist3 ? '한능검 3급+(81·82회) & 기사 가점 확보' : '토목(산업)기사 필기 병행 준비');
      actDescText = (hasHist3 && hasBonus)
        ? '한능검 3급+와 5% 가산점을 모두 확보했으므로 개편된 4과목(국어·영어·응용역학개론·토목설계 각 25문항, 총 100문항·110분) 문제풀이 시간 배분 훈련에 집중하세요.'
        : (!hasHist3
            ? '2027년 제82회 한능검 심화(2월 13일, 정기접수 1월 12일~19일)에 응시해 3급 이상을 확보하고 토목(산업)기사 5% 가산점을 병행 준비하세요.'
            : '자격증 없이 필기만으로 5점을 극복하기는 매우 어려우므로 산업기사/기사 취득과 공무원 전공 기출 병행을 권장합니다.');
      examDescText = '2027년 지방직 9급 토목직: 한국사 한능검 심화 3급+ 대체 + 필기 4과목(국어, 영어, 응용역학개론, 토목설계 · 각 25문항 총 100문항, 110분 + 법정 가산점 5%) → 면접시험.';

    } else if (targetKey === 'molit_7') {
      const m7Rule = rule || recruitRules.molit_7 || {};
      const engRate7 = m7Rule.statutoryBonuses?.engineer?.rate ?? 5;
      const indRate7 = m7Rule.statutoryBonuses?.industrial?.rate ?? 3;
      const hasLang = hasToeic;
      const hasHist = (selHistVal === 'lv1' || selHistVal === 'lv2');
      isEligible = hasLang && hasHist;
      const hasEngBonus = hasCivilEng || isRecognizedEng;
      const hasIndBonus = isRecognizedInd;
      hasBonus = hasEngBonus || hasIndBonus;
      hasPref = false;

      roundAvailabilityText = m7Rule.applicationStatusBadge || '🔵 2027 일정 공개 (PSAT 기본 7.10 · 공채접수 7.12~16 · 세부공고 1월 초)';
      roundAvailabilityClass = 'bg-blue-500/20 text-blue-300 border border-blue-500/40';

      if (isEligible) {
        tierBadgeText = '🟢 내가 입력한 조건 일치 (영어·한능검 2급+ 충족)';
        tierBadgeClass = 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40';
        statusSummaryText = '[조건 일치: 충족 / 회차 상태: 2027 일정 공개(PSAT 기본 7.10 · 공채접수 7.12~16)] 2027년 국가직 7급 일반토목의 영어·한능검(2급 이상) 요건을 충족하셨습니다! (영어·한능검 성적은 공채 접수 마감일인 2027년 7월 16일까지 발표된 성적 인정)';
        statusSummaryClass = 'text-xs text-emerald-400 font-medium mb-2';
        elBadgeText = '사전검정요건 충족 (7.16 마감일 기준)';
        elBadgeClass = 'bg-emerald-50 text-emerald-700 border-emerald-200';
        elDescHtml = '<p class="text-ink-800 font-bold">영어 대체점수 및 한국사 2급 이상 요건 일치를 확인했습니다.</p><p class="text-xs text-ink-500 mt-1">• <strong>2027년 국가직 7급 분리 일정 유의:</strong> <strong>PSAT 기본(2027년 7월 10일 시행)</strong>과 <strong>7급 공채 원서접수(2027년 7월 12~16일)</strong>가 별개로 진행됩니다.<br>• <strong>성적 인정 기준일 변경:</strong> 일반토목의 영어·한능검(2급+) 성적 인정 기준은 <strong>공채 접수 마감일인 2027년 7월 16일까지 발표된 성적</strong>으로 바뀝니다 (일반토목 선발인원 등 세부사항은 2027년 1월 초 공고 예정 · <a href="https://www.mpm.go.kr/mpm/comm/newsPress/newsPressRelease/?boardId=bbs_0000000000000029&cntId=4360&mode=view" target="_blank" rel="noopener noreferrer" class="text-brand-600 underline font-bold">인사혁신처 발표 ↗</a> · <a href="https://www.mpm.go.kr/mpm/comm/noti/mpmNotice/?boardId=bbs_0000000000000205&cntId=1135&mode=view" target="_blank" rel="noopener noreferrer" class="text-brand-600 underline font-bold">PSAT 시행계획 ↗</a>).</p>';
      } else {
        tierBadgeText = '🟡 내가 입력한 조건 보완 필요';
        tierBadgeClass = 'bg-amber-500/20 text-amber-300 border border-amber-500/40';
        statusSummaryText = '[조건 일치: 보완 필요 / 회차 상태: 2027 일정 공개(PSAT 기본 7.10 · 공채접수 7.12~16)] 2027년 국가직 7급 일반토목 지원을 위한 영어(TOEIC 700+ 등) 및 한능검 2급 이상(공채 접수 마감일인 2027.07.16까지 발표된 성적 인정) 보완이 필요합니다.';
        statusSummaryClass = 'text-xs text-amber-300 font-medium mb-2';
        elBadgeText = '사전검정요건 보완 필요';
        elBadgeClass = 'bg-amber-50 text-amber-700 border-amber-200';
        const missing = [];
        if (!hasLang) missing.push('영어 대체점수(TOEIC 700+ 등)');
        if (!hasHist) {
          if (selHistVal === 'lv3') missing.push('한국사능력검정 2급 이상(현재 3급 보유: 2급 이상 승급 필요)');
          else missing.push('한국사능력검정 2급 이상');
        }
        elDescHtml = `<p class="text-ink-800 font-bold">${missing.join(' 및 ')} 확보가 필요합니다.</p><p class="text-xs text-ink-500 mt-1">2027년 국가직 7급은 <strong>PSAT 기본(7월 10일)</strong>과 <strong>공채 원서접수(7월 12~16일)</strong>를 별개로 운영하며, 일반토목의 영어·한능검 성적은 <strong>공채 접수 마감일인 2027년 7월 16일까지 발표된 성적</strong>을 인정합니다 (선발인원 등 세부사항은 2027년 1월 초 공고 예정).</p>`;
      }

      if (hasEngBonus) {
        cardPrefBadgeText = `2차 전문과목 가산점 (기사 ${engRate7}%)`;
        cardPrefBadgeClass = 'bg-purple-50 text-purple-700 border-purple-200';
        cardPrefDescText = `토목기사 보유로 국가직 7급 2차 전문 4과목(물리학개론, 응용역학, 수리수문학, 토질역학) 만점의 ${engRate7}% 가산점을 받습니다.`;
      } else if (hasIndBonus) {
        cardPrefBadgeText = `2차 전문과목 가산점 (산업기사 ${indRate7}%)`;
        cardPrefBadgeClass = 'bg-purple-50 text-purple-700 border-purple-200';
        cardPrefDescText = `토목/건재 산업기사 보유로 국가직 7급 2차 전문과목 만점의 ${indRate7}% 가산점을 받습니다 (기사 취득 시 ${engRate7}%로 상향 가능).`;
      } else {
        cardPrefBadgeText = `2차 가산점 미확보 (기사 ${engRate7}% / 산업기사 ${indRate7}%)`;
        cardPrefBadgeClass = 'bg-ink-100 text-ink-600 border-ink-200';
        cardPrefDescText = `국가직 7급도 기사 ${engRate7}% (산업기사 ${indRate7}%) 가산점이 당락에 큰 영향을 미치므로 기사 자격 취득을 강력히 권장합니다.`;
      }

      actBadgeText = isEligible ? 'PSAT 기본(7.10) & 2차 전공 4과목 대비' : '영어·한능검 2급+(2027.07.16 기준) 확보';
      actDescText = isEligible
        ? 'PSAT 기본(2027.07.10) 별도 접수를 챙기고, 공채 원서접수(2027.07.12~16) 및 2차 전공 4과목(물리·응용역학·수리수문·토질) 심화 문제풀이에 집중하세요.'
        : '2027년 국가직 7급 일반토목 공채 접수 마감일(2027.07.16)까지 발표되는 토익 700점 이상과 한능검 2급 이상을 사전 확보하세요.';
      examDescText = '2027년 국가직 7급 일반토목: PSAT 기본(7월 10일) 별도 시행 및 공채 원서접수(7월 12~16일, 영어·한능검 7.16까지 발표분 인정) → 2차 전문과목(물리학개론, 응용역학, 수리수문학, 토질역학 각 25문항, 100분) → 3차 면접 (세부 선발인원 2027.01 초 공고 예정).';

    } else if (targetKey === 'loc_7' || targetKey === 'seoul_7') {
      // [v10.0 NEW] 2027년 지방직 7급 (일반토목) 전용 판정 분기 — 국어를 PSAT 기본으로 대체 명시
      const l7Rule = rule || recruitRules.loc_7 || {};
      const engRateL7 = l7Rule.statutoryBonuses?.engineer?.rate ?? 5;
      const indRateL7 = l7Rule.statutoryBonuses?.industrial?.rate ?? 3;
      const hasLang = hasToeic;
      const hasHist = (selHistVal === 'lv1' || selHistVal === 'lv2');
      isEligible = hasLang && hasHist;
      const hasEngBonus = hasCivilEng || isRecognizedEng;
      const hasIndBonus = isRecognizedInd;
      hasBonus = hasEngBonus || hasIndBonus;
      hasPref = false;

      roundAvailabilityText = l7Rule.applicationStatusBadge || '🔵 2027 개편 확정 (국어를 PSAT 기본으로 대체 · 지자체별 공고 확인)';
      roundAvailabilityClass = 'bg-blue-500/20 text-blue-300 border border-blue-500/40';

      if (isEligible) {
        tierBadgeText = '🟢 내가 입력한 조건 일치 (2027 지방직 7급 검정요건 충족)';
        tierBadgeClass = 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40';
        statusSummaryText = '[조건 일치: 충족 / 회차 상태: 2027 지방직 7급 개편(국어 PSAT 기본 대체)] 지방직 7급(일반토목) 공인성적 요건(영어 능력검정 + 한국사능력검정 2급 이상)을 충족하셨습니다!';
        statusSummaryClass = 'text-xs text-emerald-400 font-medium mb-2';
        elBadgeText = '사전검정요건 충족 (지방직 7급)';
        elBadgeClass = 'bg-emerald-50 text-emerald-700 border-emerald-200';
        elDescHtml = '<p class="text-ink-800 font-bold">영어 대체점수 및 한국사 2급 이상을 확보했습니다.</p><p class="text-xs text-ink-500 mt-1">• <strong>2027년 지방직 7급 핵심 개편:</strong> 기존 지필 국어 과목을 <strong>PSAT 기본으로 대체</strong>하고 전공 4과목(물리학개론·응용역학·수리수문학·토질역학) 필기와 분리 시행합니다 (<a href="https://www.mois.go.kr/frt/bbs/type010/commonSelectBoardArticle.do?bbsId=BBSMSTR_000000000008&nttId=117977" target="_blank" rel="noopener noreferrer" class="text-brand-600 underline font-bold">행정안전부 지방직 개편 발표 ↗</a>).<br>• <strong>지자체별 일정 확인:</strong> 시·도별 원서접수, 성적 등록 마감일 및 전공 필기 일정은 <a href="https://local.gosi.go.kr" target="_blank" rel="noopener noreferrer" class="text-brand-600 underline font-bold">자치단체 원서접수센터(LocalGosi) 해당 공고 ↗</a>에서 확인하세요.</p>';
      } else {
        tierBadgeText = '🟡 내가 입력한 조건 보완 필요';
        tierBadgeClass = 'bg-amber-500/20 text-amber-300 border border-amber-500/40';
        statusSummaryText = '[조건 일치: 보완 필요 / 회차 상태: 2027 지방직 7급 개편(국어 PSAT 기본 대체)] 지방직 7급(일반토목) 응시를 위한 영어 대체성적(TOEIC 700점 등) 및 한능검 2급 이상 보완이 필요합니다.';
        statusSummaryClass = 'text-xs text-amber-300 font-medium mb-2';
        elBadgeText = '사전검정요건 보완 필요';
        elBadgeClass = 'bg-amber-50 text-amber-700 border-amber-200';
        const missing = [];
        if (!hasLang) missing.push('영어 대체점수(TOEIC 700+ 등)');
        if (!hasHist) {
          if (selHistVal === 'lv3') missing.push('한국사능력검정 2급 이상(현재 3급 보유: 2급 이상 승급 필요)');
          else missing.push('한국사능력검정 2급 이상');
        }
        elDescHtml = `<p class="text-ink-800 font-bold">${missing.join(' 및 ')} 확보가 필요합니다.</p><p class="text-xs text-ink-500 mt-1">2027년 지방직 7급은 <strong>국어를 PSAT 기본으로 대체</strong>하며, 영어·한능검(2급 이상) 검정대체 및 2차 전공 4과목(물리·응용역학·수리수문학·토질역학) 지필로 시행됩니다. 지자체별 접수·전공 필기 일정은 <a href="https://local.gosi.go.kr" target="_blank" rel="noopener noreferrer" class="text-brand-600 underline font-bold">해당 지자체 공고 ↗</a>를 확인하세요.</p>`;
      }

      if (hasEngBonus) {
        cardPrefBadgeText = `전공과목 가산점 확보 (기사 ${engRateL7}%)`;
        cardPrefBadgeClass = 'bg-purple-50 text-purple-700 border-purple-200';
        cardPrefDescText = `토목기사 등 관련 기사 보유로 지방직 7급 전공 필기 만점의 ${engRateL7}% 법정 가산점을 받습니다.`;
      } else if (hasIndBonus) {
        cardPrefBadgeText = `전공과목 가산점 확보 (산업기사 ${indRateL7}%)`;
        cardPrefBadgeClass = 'bg-purple-50 text-purple-700 border-purple-200';
        cardPrefDescText = `관련 산업기사 보유로 지방직 7급 전공 필기 만점의 ${indRateL7}% 가산점을 받습니다 (기사 취득 시 ${engRateL7}%로 상향 가능).`;
      } else {
        cardPrefBadgeText = `법정 가산점 미확보 (기사 ${engRateL7}% / 산업기사 ${indRateL7}%)`;
        cardPrefBadgeClass = 'bg-ink-100 text-ink-600 border-ink-200';
        cardPrefDescText = `지방직 7급 일반토목에서도 기사 ${engRateL7}%(산업기사 ${indRateL7}%) 가산점이 합격선에 결정적이므로 기사 취득을 권장합니다.`;
      }

      actBadgeText = isEligible ? 'PSAT 기본(국어 대체) & 전공 4과목 집중' : '영어·한국사 사전 성적 조기 완성';
      actDescText = isEligible
        ? '2027년 지방직 7급은 국어를 PSAT 기본으로 대체하므로 PSAT 기본(7.10) 응시와 전공 4과목(물리학개론, 응용역학, 수리수문학, 토질역학) 학습을 병행하고 지자체별 공고 일정을 확인하세요.'
        : '영어(토익 700+ 등)와 한능검 2급 이상을 먼저 확보하고 지자체별 거주지 제한 및 접수 일정을 해당 공고문에서 확인하세요.';
      examDescText = '2027년 지방직 7급 일반토목: 국어를 PSAT 기본으로 대체 + 전공 4과목 지필(물리학개론, 응용역학, 수리수문학, 토질역학) → 지자체별 면접 (지자체별 접수·전공 필기 일정은 해당 공고 확인).';

    } else if (targetKey === 'nat_9') {
      // [v10.0 NEW] 2027년 국가직 9급 (일반토목) 전용 판정 분기 — 필기 2027.03.27, 한능검 3급+(3.26까지 발표분 인정), 4과목 각 25문항 총 100문항·110분
      const n9Rule = rule || recruitRules.nat_9 || {};
      const hasEngBonus = hasCivilEng || isRecognizedEng;
      const hasIndBonus = isRecognizedInd;
      const hasHist3 = (selHistVal === 'lv1' || selHistVal === 'lv2' || selHistVal === 'lv3');
      hasBonus = hasEngBonus || hasIndBonus;
      isEligible = hasHist3;
      hasPref = false;

      roundAvailabilityText = n9Rule.applicationStatusBadge || '🔵 2027 시험일정 공개 (필기 2027.03.27 · 원서접수 전)';
      roundAvailabilityClass = 'bg-blue-500/20 text-blue-300 border border-blue-500/40';

      const n9LawLinkHtml = '<p class="text-xs text-ink-600 mt-1.5 pt-1.5 border-t border-ink-200/60">• <strong>2027년 국가직 9급 일정 및 한능검 인정 기준:</strong> 필기시험은 <strong>2027년 3월 27일</strong> 시행되며, <strong>한능검 심화 3급 이상은 2027년 3월 26일까지 발표된 성적을 인정</strong>합니다 (나머지 4과목 각 25문항, 총 100문항·110분 개편).<br>• <strong>활용 가능한 한능검 일정:</strong> <strong>2027년 제82회 심화(시험 2027년 2월 13일 · 정기접수 1월 12일~19일 · 발표 2월 26일)</strong> (<a href="https://www.mpm.go.kr/mpm/comm/newsPress/newsPressRelease/?boardId=bbs_0000000000000029&cntId=4360&mode=view" target="_blank" rel="noopener noreferrer" class="text-brand-600 hover:underline font-bold">[인사혁신처 일정 발표] ↗</a> · <a href="https://www.mpm.go.kr/mpm/comm/policyPR/mpmFocus/?boardId=bbs_0000000000000127&cntId=191&mode=view" target="_blank" rel="noopener noreferrer" class="text-brand-600 hover:underline font-bold">[9급 시험 개편안] ↗</a> · <a href="https://www.history.go.kr/board/boardDetail.do?itemId=000000066240&itemIndex=0&menuId=000000000944&totalCount=128" target="_blank" rel="noopener noreferrer" class="text-brand-600 hover:underline font-bold">[국사편찬위원회 일정] ↗</a>).</p>';
      if (hasHist3 && hasEngBonus) {
        tierBadgeText = '🟢 2027 응시요건(한능검 3급+) 일치 · 법정 가산점 확보 5%';
        tierBadgeClass = 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40';
        statusSummaryText = '[조건 일치: 충족 / 회차 상태: 2027 필기 3월 27일 시행 예정] 2027년 국가직 9급 한국사 대체 요건(한능검 심화 3급 이상, 3월 26일까지 발표분 인정)과 법정 직렬 가산점(기사 5%)을 모두 확보하셨습니다!';
        statusSummaryClass = 'text-xs text-emerald-400 font-medium mb-2';
        elBadgeText = '한능검 3급+ 충족 · 가산점 5%';
        elBadgeClass = 'bg-emerald-50 text-emerald-700 border-emerald-200';
        elDescHtml = '<p class="text-ink-800 font-bold">2027년 국가직 9급 한능검 심화 3급+ 충족 및 기사 5% 가산점 적용 대상입니다.</p><p class="text-xs text-ink-500 mt-1">2027년 국가직 9급 공채(필기 3월 27일 · 국어·영어·응용역학개론·토목설계 4과목 각 25문항, 총 100문항·110분) 각 과목 만점의 5% 가산점이 부여됩니다.</p>' + n9LawLinkHtml;
      } else if (hasHist3 && hasIndBonus) {
        tierBadgeText = '🟢 2027 응시요건(한능검 3급+) 일치 · 법정 가산점 확보 5%';
        tierBadgeClass = 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40';
        statusSummaryText = '[조건 일치: 충족 / 회차 상태: 2027 필기 3월 27일 시행 예정] 2027년 국가직 9급 한국사 대체 요건(한능검 심화 3급 이상, 3월 26일까지 발표분 인정)과 법정 직렬 가산점(산업기사 5%)을 모두 확보하셨습니다!';
        statusSummaryClass = 'text-xs text-emerald-400 font-medium mb-2';
        elBadgeText = '한능검 3급+ 충족 · 가산점 5%';
        elBadgeClass = 'bg-emerald-50 text-emerald-700 border-emerald-200';
        elDescHtml = '<p class="text-ink-800 font-bold">2027년 국가직 9급 한능검 심화 3급+ 충족 및 산업기사 5% 가산점 적용 대상입니다.</p><p class="text-xs text-ink-500 mt-1">공무원임용시험령 기준 9급 시설직렬(일반토목)은 인정 산업기사 보유 시 기사와 동일하게 <strong>과목별 만점의 5%</strong> 가산점을 받습니다.</p>' + n9LawLinkHtml;
      } else if (!hasHist3) {
        tierBadgeText = hasBonus ? '🟡 2027 한능검(심화 3급+) 확보 필요 · 가산점 5% 보유' : '🟡 2027 한능검(심화 3급+) 및 가산점(5%) 확보 필요';
        tierBadgeClass = 'bg-amber-500/20 text-amber-300 border border-amber-500/40';
        statusSummaryText = '[조건 일치: 한능검 3급+ 보완 필요 / 회차 상태: 2027 필기 3월 27일] 2027년 국가직 9급(필기 3.27)은 2027년 3월 26일까지 발표된 한능검 심화 3급 이상 성적이 필수입니다. 제82회(2027.02.13, 정기접수 1.12~1.19)에 응시하세요.';
        statusSummaryClass = 'text-xs text-amber-300 font-medium mb-2';
        elBadgeText = '한능검 3급+(3.26 기준) 필요';
        elBadgeClass = 'bg-amber-50 text-amber-700 border-amber-200';
        elDescHtml = `<p class="text-ink-800 font-bold">2027년 국가직 9급(필기 3월 27일) 응시를 위해 3월 26일까지 발표된 한능검 심화 3급 이상 성적이 필요합니다 (${hasBonus ? '기사/산업기사 5% 가산점은 확보됨' : '가산점 자격증 미보유'}).</p><p class="text-xs text-ink-500 mt-1">2027년 제82회 심화(2월 13일 시행, 정기접수 1월 12일~19일)를 통해 3월 26일 전까지 성적을 확보하세요.</p>` + n9LawLinkHtml;
      } else {
        tierBadgeText = '🟢 2027 한능검(3급+) 충족 · 🟡 가산점 미보유 (0%)';
        tierBadgeClass = 'bg-amber-500/20 text-amber-300 border border-amber-500/40';
        statusSummaryText = '2027년 국가직 9급 한능검 심화 3급+ 요건은 충족했으나, 합격선 돌파를 위해 법정 직렬 가산점(산업기사 이상 5%) 확보가 중요합니다.';
        statusSummaryClass = 'text-xs text-amber-300 font-medium mb-2';
        elBadgeText = '한능검 충족 · 가산점 미보유 (0%)';
        elBadgeClass = 'bg-amber-50 text-amber-700 border-amber-200';
        elDescHtml = '<p class="text-ink-800 font-bold">한능검 심화 3급+ 보유 / 가산 대상 자격증 미보유 상태입니다.</p><p class="text-xs text-ink-500 mt-1">토목산업기사 또는 토목기사 취득 시 4과목(각 25문항) 과목별 만점의 5% 가산점을 받습니다.</p>' + n9LawLinkHtml;
      }

      cardPrefBadgeText = '우대조건 없음 (필기 선발)';
      cardPrefBadgeClass = 'bg-ink-700 text-slate-300 border border-ink-600';
      cardPrefDescText = '2027년 국가공무원 9급 공채(필기 3월 27일)는 한능검 심화 3급 이상(3월 26일까지 발표된 성적 인정)으로 한국사를 대체하고, 나머지 4과목(국어·영어·응용역학개론·토목설계) 각 25문항 총 100문항·110분 필기 및 면접으로 선발합니다.';

      actBadgeText = (hasHist3 && hasBonus) ? '4과목(각 25문항·110분) 회독 & 3.27 필기 대비' : (!hasHist3 ? '한능검 3급+(82회 2.13, 접수 1.12~19) 확보' : '토목(산업)기사 필기 병행 준비');
      actDescText = (hasHist3 && hasBonus)
        ? '한능검 3급+와 5% 가산점을 모두 확보했으므로 2027년 3월 27일 필기시험에 맞춰 국어·영어·응용역학개론·토목설계(각 25문항, 총 100문항·110분) 실전 모의고사에 집중하세요.'
        : (!hasHist3
            ? '2027년 제82회 심화(2월 13일, 정기접수 1월 12일~19일)에 응시해 2027년 3월 26일까지 발표되는 한능검 3급 이상 성적을 반드시 확보하세요.'
            : '자격증 가산점 5% 확보를 위해 토목(산업)기사 취득과 공무원 전공 기출 풀이를 병행하세요.');
      examDescText = '2027년 국가직 9급 일반토목(필기 2027.03.27): 한능검 심화 3급+(3.26까지 발표분 인정) + 필기 4과목(국어, 영어, 응용역학개론, 토목설계 · 각 25문항 총 100문항, 110분 + 법정 가산점 5%) → 면접시험.';

    } else if (targetKey === 'safety_major') {
      // [v10.9 FIX] 건설안전·시설물진단 전문직: 별표 11 기관 등록기준(기술인력) 일치 및 자격증 미선택 시 '입력 정보로는 확인되지 않음' 판정
      isEligible = hasSafety;
      needsVerify = true;
      hasPref = hasSpeaking || hasIntern || hasGpa;
      const safetyLawLinksHtml = '<div class="mt-2 pt-1.5 border-t border-ink-200/60 flex flex-wrap gap-3 text-[11px] font-bold">' +
        '<a href="https://www.law.go.kr/LSW/lsInfoP.do?ancYnChk=0&lsId=003786" target="_blank" rel="noopener noreferrer" class="text-brand-600 hover:underline">[산안법 시행령(별표 4) 법령] ↗</a>' +
        '<a href="https://law.go.kr/lbook/lbFileDownload.do?flExt=pdf&lbookConflSeq=100139&lbookSeq=100665" target="_blank" rel="noopener noreferrer" class="text-brand-600 hover:underline">[안전관리자 자격 기준(PDF)] ↗</a>' +
        '<a href="https://www.law.go.kr/LSW/flDownload.do?bylClsCd=110201&flSeq=159691383&gubun=" target="_blank" rel="noopener noreferrer" class="text-brand-600 hover:underline">[진단기관 등록기준·기술인력(시설물안전법 시행령 별표 11)] ↗</a>' +
        '</div>';

      if (hasSafety && hasCivilEng) {
        tierBadgeText = '🟢 안전관리자 자격 확인 · 🟡 진단기관 등록기준 추가 확인';
        tierBadgeClass = 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40';
        statusSummaryText = `${safetyCertName} 및 토목기사 보유: 안전관리자 선임 자격(산안법 시행령 별표 4)은 확인되나, 시설물 진단기관 기술인력(시설물안전법 시행령 별표 11 기관 등록기준)은 등록 분야·기술등급·법정 교육 등 추가 조건을 별도 확인해야 합니다.`;
        statusSummaryClass = 'text-xs text-emerald-400 font-medium mb-2';
        elBadgeText = '안전관리자 가능 / 진단 등록기준 확인';
        elBadgeClass = 'bg-emerald-50 text-emerald-700 border-emerald-200';
        elDescHtml = `<p class="text-ink-800 font-bold">${safetyCertName} + 토목기사 보유 (직무별 법정 추가 조건 구분 확인 필수)</p>` +
          '<p class="text-xs text-ink-500 mt-1">• <strong>안전관리자 선임(산안법 시행령 별표 4):</strong> 안전기사 보유로 법정 선임 자격 기준에 해당하나 사업장 업종·규모별 선임 기준을 확인하세요.<br>• <strong>안전진단전문기관 등록기준 기술인력(시설물안전법 시행령 별표 11):</strong> 자격증만으로 자동 충족되지 않으며, 해당 기관의 <strong>등록 분야(교량·터널, 수리시설, 항만, 건축 등), 건설기술인 기술등급(특급·고급·중급·초급), 정밀안전진단 법정 교육 이수</strong> 등 추가 조건을 확인해야 합니다.</p>' + safetyLawLinksHtml;
      } else if (hasSafety && !hasCivilEng) {
        tierBadgeText = '🟢 안전관리자 자격 확인 · 🟡 진단기관 등록기준 별도 확인';
        tierBadgeClass = 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40';
        statusSummaryText = `${safetyCertName} 보유: 안전관리자 선임 자격(산안법 시행령 별표 4)에는 해당하나, 시설물 안전진단전문기관 기술인력(시설물안전법 시행령 별표 11 기관 등록기준) 지원 시에는 토목 관련 자격·등록 분야·건설기술인 기술등급·법정 교육 등 추가 조건을 별도 확인해야 합니다.`;
        statusSummaryClass = 'text-xs text-emerald-400 font-medium mb-2';
        elBadgeText = '안전관리자 가능 / 진단 별도 확인';
        elBadgeClass = 'bg-emerald-50 text-emerald-700 border-emerald-200';
        elDescHtml = `<p class="text-ink-800 font-bold">${safetyCertName} 보유 (안전관리자 선임 가능 · 시설물 진단은 별도 요건 확인 필요)</p>` +
          `<p class="text-xs text-ink-500 mt-1">• <strong>안전관리자 선임(산안법 시행령 별표 4):</strong> ${safetyCertName} 보유로 안전관리자 법정 선임 자격에 해당합니다.<br>• <strong>안전진단전문기관 등록기준 기술인력(시설물안전법 시행령 별표 11):</strong> 토목 분야 진단기관은 토목기사 등 관련 건설기술인 자격과 <strong>해당 등록 분야(교량·터널/수리/항만 등), 기술등급, 법정 안전진단 교육 이수</strong> 요건을 별도로 요구하므로 추가 확인이 필요합니다.</p>` + safetyLawLinksHtml;
      } else if (!hasSafety && hasCivilEng) {
        tierBadgeText = '🟡 입력 정보로는 확인되지 않음 (안전관리자 타 경로·진단 등록기준 확인)';
        tierBadgeClass = 'bg-amber-500/20 text-amber-300 border border-amber-500/40';
        statusSummaryText = '현재 선택된 항목(토목기사 단독)만으로는 안전관리자 선임 자격이 입력 정보로는 확인되지 않으며(안전 관련 학위·실무경력 등 산안법 시행령 별표 4의 다른 인정 경로는 별도 확인 필요), 시설물 진단기관 기술인력(시설물안전법 시행령 별표 11 기관 등록기준)도 등록 분야·기술등급·법정 교육 등 추가 조건을 확인해야 합니다.';
        statusSummaryClass = 'text-xs text-amber-300 font-medium mb-2';
        elBadgeText = '입력 정보로는 확인되지 않음';
        elBadgeClass = 'bg-amber-50 text-amber-700 border-amber-200';
        elDescHtml = '<p class="text-ink-800 font-bold">입력 정보로는 확인되지 않음 (안전관리자 타 인정 경로 및 진단기관 등록기준 별도 확인 필요)</p>' +
          '<p class="text-xs text-ink-500 mt-1">• <strong>안전관리자 선임(산안법 시행령 별표 4):</strong> 안전기사를 선택하지 않아 <strong>입력 정보로는 확인되지 않음</strong> 상태입니다. 토목기사만으로는 선임 자격이 직접 확인되지 않으나, 안전공학 등 <strong>안전 관련 학위 취득, 산업기사+실무경력, 건설기술인 실무경력+양성교육</strong> 등 다른 법정 인정 경로 해당 여부를 확인하세요.<br>• <strong>안전진단전문기관 등록기준 기술인력(시설물안전법 시행령 별표 11):</strong> 토목기사 자격만으로 요건이 자동 완결되지 않으며, <strong>해당 등록 분야(교량·터널, 수리시설, 항만 등), 건설기술인 기술등급, 정밀안전진단 법정 교육 이수</strong> 등 추가 조건을 반드시 확인해야 합니다.</p>' + safetyLawLinksHtml;
      } else {
        tierBadgeText = '🟡 입력 정보로는 확인되지 않음 (직무별 법정 자격·인정 경로 확인 필요)';
        tierBadgeClass = 'bg-amber-500/20 text-amber-300 border border-amber-500/40';
        statusSummaryText = '현재 선택된 자격증 정보가 없어 안전관리자 선임 자격 및 진단기관 기술인력 해당 여부가 입력 정보로는 확인되지 않습니다. 안전 관련 학위 등 다른 인정 경로(산안법 시행령 별표 4) 또는 진단기관 등록기준(시설물안전법 시행령 별표 11)을 확인하세요.';
        statusSummaryClass = 'text-xs text-amber-300 font-medium mb-2';
        elBadgeText = '입력 정보로는 확인되지 않음';
        elBadgeClass = 'bg-amber-50 text-amber-700 border-amber-200';
        elDescHtml = '<p class="text-ink-800 font-bold">입력 정보로는 확인되지 않음 (안전 관련 학위 등 타 인정 경로 및 직무별 등록기준 확인 필요)</p>' +
          '<p class="text-xs text-ink-500 mt-1">• <strong>안전관리자 선임(산안법 시행령 별표 4):</strong> 건설안전·산업안전기사 미선택 시 <strong>입력 정보로는 확인되지 않음</strong>으로 표시됩니다(안전 관련 학위 취득, 산업기사+실무경력 등 다른 법정 인정 경로 해당 시 선임 가능).<br>• <strong>안전진단전문기관 등록기준 기술인력(시설물안전법 시행령 별표 11):</strong> 토목기사 등 관련 자격 및 <strong>해당 등록 분야·기술등급·법정 교육</strong> 조건 확인 필요</p>' + safetyLawLinksHtml;
      }

      if (hasPref) {
        cardPrefBadgeText = '직무/실무 우대 확보';
        cardPrefBadgeClass = 'bg-purple-50 text-purple-700 border-purple-200';
        cardPrefDescText = '어학 성적, 현장실습 경험, 학점 등을 갖추어 대형 시공사 안전환경팀 및 안전진단 전문기관 지원에 유리합니다.';
      } else {
        cardPrefBadgeText = '안전·진단 법령 및 등록기준 숙지 권장';
        cardPrefBadgeClass = 'bg-ink-100 text-ink-600 border-ink-200';
        cardPrefDescText = '안전관리자는 산업안전보건법 시행령 [별표 4]·위험성평가(KOSHA-MS)를, 시설물 진단은 시설물안전법 시행령 [별표 11](안전진단전문기관 등록기준·기술인력)을 구분해 확인하세요.';
      }

      actBadgeText = hasSafety ? (hasCivilEng ? '직무별 추가 법정조건 대조 & 실무면접 대비' : '시설물진단 희망 시 토목기사·기술등급 확인') : (hasCivilEng ? '안전관리자 인정경로·안전기사 확인 & 진단 등록기준 대조' : '안전관리자 자격 기준·진단 등록기준 확인');
      actDescText = hasSafety
        ? '안전관리자 선임 자격은 확인되나, 시설물 진단기관 지원 시에는 해당 등록 분야(교량·터널/수리 등)·건설기술인 기술등급·법정 교육 요건(시설물안전법 시행령 별표 11)을 공고문과 법령 별표에서 추가로 대조하세요.'
        : (hasCivilEng
            ? '입력된 정보(토목기사)만으로는 안전관리자 선임 자격이 확인되지 않으므로 안전 관련 학위 등 다른 인정 경로(산안법 시행령 별표 4) 또는 안전기사 취득을 검토하고, 진단기관 지원 시에는 별표 11의 등록 분야·기술등급·교육 조건을 확인하세요.'
            : '안전관리자 자격 기준(산안법 시행령 별표 4: 안전기사 또는 안전 관련 학위 등)과 안전진단전문기관 등록기준(시설물안전법 시행령 별표 11: 토목기사 등 기술인력 기준) 중 목표 직무의 요건을 먼저 확인하세요.');
      examDescText = '안전·진단 트랙: 서류전형(안전관리자 선임 자격[산안법 시행령 별표 4] vs 진단기관 등록기준 기술인력[시설물안전법 시행령 별표 11: 분야·기술등급·교육] 구분 심사) → 인적성 → 직무면접.';

    } else if (targetKey === 'const_major') {
      // 대형 건설사: 기사 자격증 + 공인어학(말하기 또는 토익)
      const hasLang = (hasSpeaking || hasToeic);
      isEligible = hasCivilEng && hasLang;
      hasPref = hasSpeaking || hasSafety || hasIntern;

      if (isEligible) {
        tierBadgeText = '🟢 선택한 준비 항목 충족';
        tierBadgeClass = 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40';
        statusSummaryText = '선택하신 대형 건설사 대표 준비 항목(토목기사 + 공인어학)을 충족하셨습니다! [업계 경향 참고치]';
        statusSummaryClass = 'text-xs text-emerald-400 font-medium mb-2';
        elBadgeText = '대표 준비 항목 충족';
        elBadgeClass = 'bg-emerald-50 text-emerald-700 border-emerald-200';
        elDescHtml = '<p class="text-ink-800 font-bold">토목기사 자격증 및 공인어학 성적 요건을 확인했습니다.</p><p class="text-xs text-ink-500 mt-1">대형 건설사(시공 능력 상위사) 신입 공채 서류전형 기본 경쟁력을 확보했습니다.</p>';
      } else {
        tierBadgeText = '🟡 준비 권장 (토목기사 취득 권장)';
        tierBadgeClass = 'bg-amber-500/20 text-amber-300 border border-amber-500/40';
        statusSummaryText = '대형 건설사 취업 경쟁력 강화를 위해 토목기사 및 공인어학 취득이 권장됩니다. (※ 업계 대표 준비 예시 기준 권장 사항이며, 세부 요건은 개별 채용공고를 확인하세요)';
        statusSummaryClass = 'text-xs text-amber-300 font-medium mb-2';
        elBadgeText = '준비 권장 (토목기사 취득 권장)';
        elBadgeClass = 'bg-amber-50 text-amber-700 border-amber-200';
        const missing = [];
        if (!hasCivilEng) missing.push('토목기사 자격증');
        if (!hasLang) missing.push('공인어학성적(스피킹/토익)');
        elDescHtml = `<p class="text-ink-800 font-bold">${missing.join(' 및 ')} 취득을 권장합니다.</p><p class="text-xs text-ink-500 mt-1">대형 시공사는 채용 공고에 따라 세부 자격요건이 상이하므로, 이는 업계 일반 경향에 따른 준비 권장 사항입니다.</p>`;
      }

      if (hasPref) {
        cardPrefBadgeText = '우대요건 다수 확보';
        cardPrefBadgeClass = 'bg-purple-50 text-purple-700 border-purple-200';
        const prefItems = [];
        if (hasSpeaking) prefItems.push('영어 말하기(OPIc/토스)');
        if (hasSafety) prefItems.push(safetyCertName);
        if (hasIntern) prefItems.push('현장실습/인턴');
        cardPrefDescText = prefItems.join(', ') + ' 보유로 시공사 채용에서 직무 적합성을 설명하는 데 유리합니다.';
      } else {
        cardPrefBadgeText = '우대역량 추가 권장';
        cardPrefBadgeClass = 'bg-ink-100 text-ink-600 border-ink-200';
        cardPrefDescText = '영어 말하기(OPIc IM2+ / 토스 130+) 및 건설안전기사 취득 시 서류 지원 및 면접에서 관련 준비 경험을 설명하는 데 도움이 됩니다.';
      }

      actBadgeText = isEligible ? '직무역량 자기소개서 및 면접 대비' : '기사 자격증 및 어학 조기 취득';
      actDescText = isEligible
        ? '지원 자격을 충족했으므로 직무 경험(현장견학, 캡스톤 디자인, 전공 프로젝트)을 STAR 기법으로 정리하고 건설 직무면접을 준비하세요.'
        : '토목기사 1차/2차 마감과 함께 어학성적을 먼저 확보하여 하반기/상반기 공채 일정에 맞추세요.';
      examDescText = '대형 건설사 채용: 서류전형 → 인적성검사(HMAT, GSAT 등 종합적성평가) → 직무역량 면접(전공 PT) → 임원 면접.';

    } else if (targetKey === 'design_major') {
      // 대형 종합엔지니어링사: 토목기사 + CAD/BIM 전공설계도구 + 학점
      isEligible = hasCivilEng && hasTool;
      hasPref = hasGpa || hasSpeaking || hasToeic;

      if (isEligible) {
        tierBadgeText = '🟢 선택한 준비 항목 충족';
        tierBadgeClass = 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40';
        statusSummaryText = '선택하신 메이저 설계사 대표 준비 항목(토목기사 + CAD/수치해석 툴 역량)을 충족하셨습니다! [업계 경향 참고치]';
        statusSummaryClass = 'text-xs text-emerald-400 font-medium mb-2';
        elBadgeText = '설계 권장항목 충족';
        elBadgeClass = 'bg-emerald-50 text-emerald-700 border-emerald-200';
        elDescHtml = '<p class="text-ink-800 font-bold">토목기사 자격증 및 도면 해독/CAD 툴 활용 역량을 갖추었습니다.</p><p class="text-xs text-ink-500 mt-1">상위 엔지니어링사 설계부서 신입 지원 기준에 부합합니다.</p>';
      } else {
        tierBadgeText = '🟡 준비 권장 (토목기사 취득 권장)';
        tierBadgeClass = 'bg-amber-500/20 text-amber-300 border border-amber-500/40';
        statusSummaryText = '메이저 종합설계사 취업 경쟁력 강화를 위해 토목기사 및 전공 CAD/수치해석 툴 역량 확보가 권장됩니다. (※ 업계 대표 준비 예시 기준 권장 사항이며, 세부 요건은 개별 채용공고를 확인하세요)';
        statusSummaryClass = 'text-xs text-amber-300 font-medium mb-2';
        elBadgeText = '준비 권장 (토목기사 취득 권장)';
        elBadgeClass = 'bg-amber-50 text-amber-700 border-amber-200';
        const missing = [];
        if (!hasCivilEng) missing.push('토목기사');
        if (!hasTool) missing.push('CAD/BIM 프로그램 역량');
        elDescHtml = `<p class="text-ink-800 font-bold">${missing.join(' 및 ')} 확보를 권장합니다.</p><p class="text-xs text-ink-500 mt-1">엔지니어링사는 채용 공고별로 전형이 상이하므로, 이는 업계 일반 경향에 따른 준비 권장 사항입니다.</p>`;
      }

      if (hasPref) {
        cardPrefBadgeText = '학업/어학 우대 확보';
        cardPrefBadgeClass = 'bg-purple-50 text-purple-700 border-purple-200';
        cardPrefDescText = '전공 학점(3.5+) 및 어학 성적으로 설계 이론 지식과 글로벌 사업 역량을 증명할 수 있습니다.';
      } else {
        cardPrefBadgeText = '포트폴리오 보완 권장';
        cardPrefBadgeClass = 'bg-ink-100 text-ink-600 border-ink-200';
        cardPrefDescText = '학부 캡스톤 디자인, 구조/지반/수자원 해석 프로젝트 성과물로 전공 실무 역량을 입증하세요.';
      }

      actBadgeText = isEligible ? '설계 프로젝트 포트폴리오 제작' : '토목기사 취득 및 CAD 자격증 준비';
      actDescText = isEligible
        ? '설계 도구 활용 능력을 입증할 수 있는 전공 캡스톤 보고서, 도면 작성 결과물, 구조해석 사례를 포트폴리오로 바인딩하세요.'
        : '설계사의 1차 관문인 토목기사를 취득하고 학부 전공 수업을 통해 AutoCAD 2D 도면 작성 역량을 배양하세요.';
      examDescText = '종합엔지니어링사 전형: 서류전형(학점/프로젝트 중시) → 1차 실무진 면접(전공 설계 지식, 도면 이해도) → 2차 임원 면접.';

    } else {
      // ---------------------------------------------------------------------
      // TRACK-LEVEL EVALUATION (When targetKey is not in TARGET_COMPANY_DB)
      // ---------------------------------------------------------------------
      if (track === 'construction') {
        const hasLang = (hasSpeaking || hasToeic);
        isEligible = hasCivilEng && hasLang;
        hasPref = hasSpeaking || hasSafety || hasIntern;

        if (isEligible) {
          tierBadgeText = '🟢 선택한 준비 항목 보유';
          tierBadgeClass = 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40';
          statusSummaryText = '선택하신 대형 건설사의 필수 준비 요건(토목기사 + 공인어학 성적)을 확인하셨습니다! (※ 실제 지원요건은 목표 시공사 채용공고 확인)';
          statusSummaryClass = 'text-xs text-emerald-400 font-medium mb-2';
          elBadgeText = '선택한 준비 항목 보유';
          elBadgeClass = 'bg-emerald-50 text-emerald-700 border-emerald-200';
          elDescHtml = '<p class="text-ink-800 font-bold">토목기사 및 공인어학 성적 기준을 확보했습니다.</p><p class="text-xs text-ink-500 mt-1">대형 시공사 서류전형 지원 기준에 부합합니다.</p>';
        } else {
          tierBadgeText = '🟡 추가 준비 권장';
          tierBadgeClass = 'bg-amber-500/20 text-amber-300 border border-amber-500/40';
          statusSummaryText = '시공/건설 트랙 지원을 위해 토목기사 및 어학성적 확보가 권장됩니다.';
          statusSummaryClass = 'text-xs text-amber-300 font-medium mb-2';
          elBadgeText = '추가 준비 권장';
          elBadgeClass = 'bg-amber-50 text-amber-700 border-amber-200';
          const missing = [];
          if (!hasCivilEng) missing.push('토목기사');
          if (!hasLang) missing.push('공인어학성적');
          elDescHtml = `<p class="text-ink-800 font-bold">${missing.join(' 및 ')} 확보가 필요합니다.</p><p class="text-xs text-ink-500 mt-1">시공사 채용을 위해 필수 요건을 먼저 완성하세요.</p>`;
        }

        if (hasPref) {
          cardPrefBadgeText = '우대요건 다수 확보';
          cardPrefBadgeClass = 'bg-purple-50 text-purple-700 border-purple-200';
          const fallbackPrefItems = [];
          if (hasSpeaking) fallbackPrefItems.push('영어 말하기 성적');
          if (hasSafety) fallbackPrefItems.push(safetyCertName);
          if (hasIntern) fallbackPrefItems.push('현장실습 경험');
          cardPrefDescText = fallbackPrefItems.join(', ') + ' 보유로 시공 트랙 핵심 우대 스펙을 갖추셨습니다.';
        } else {
          cardPrefBadgeText = '우대역량 추가 권장';
          cardPrefBadgeClass = 'bg-ink-100 text-ink-600 border-ink-200';
          cardPrefDescText = '영어 말하기(OPIc/토스) 및 건설안전기사 취득 시 취업 경쟁력이 크게 높아집니다.';
        }

        actBadgeText = isEligible ? '시공 실무 프로젝트 정리' : '토목기사 및 어학 집중';
        actDescText = isEligible
          ? '자격 요건을 갖추었으므로 현장 실습 경험, 캡스톤 프로젝트 성과를 자기소개서에 녹여내고 면접을 대비하세요.'
          : '토목기사와 어학성적을 최우선으로 취득하세요.';
        examDescText = '시공 트랙: 서류전형 → 직무적성검사(GSAT, HMAT 등) → 전공 PT 면접 → 임원 면접.';

      } else if (track === 'consulting') {
        isEligible = hasCivilEng && hasTool;
        hasPref = hasGpa || hasSpeaking || hasToeic;

        if (isEligible) {
          tierBadgeText = '🟢 준비 권장 항목 충족';
          tierBadgeClass = 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40';
          statusSummaryText = '설계/엔지니어링 트랙의 권장 역량(토목기사 + CAD/설계툴)을 충족하셨습니다!';
          statusSummaryClass = 'text-xs text-emerald-400 font-medium mb-2';
          elBadgeText = '설계 권장요건 충족';
          elBadgeClass = 'bg-emerald-50 text-emerald-700 border-emerald-200';
          elDescHtml = '<p class="text-ink-800 font-bold">토목기사 및 CAD/BIM 전공 소프트웨어 역량을 갖추었습니다.</p><p class="text-xs text-ink-500 mt-1">엔지니어링사 실무 지원 역량에 부합합니다.</p>';
        } else {
          tierBadgeText = '🟡 추가 준비 권장';
          tierBadgeClass = 'bg-amber-500/20 text-amber-300 border border-amber-500/40';
          statusSummaryText = '설계 트랙 지원을 위해 토목기사와 CAD/설계 소프트웨어 역량 확보가 권장됩니다.';
          statusSummaryClass = 'text-xs text-amber-300 font-medium mb-2';
          elBadgeText = '설계역량 보완 권장';
          elBadgeClass = 'bg-amber-50 text-amber-700 border-amber-200';
          elDescHtml = '<p class="text-ink-800 font-bold">토목기사 자격증 및 CAD 실습 역량 확보를 추천합니다.</p><p class="text-xs text-ink-500 mt-1">설계 사무소 입사를 위해 필수적인 기본기입니다.</p>';
        }

        if (hasPref) {
          cardPrefBadgeText = '학업/어학 우대 확보';
          cardPrefBadgeClass = 'bg-purple-50 text-purple-700 border-purple-200';
          cardPrefDescText = '전공 학점(3.5+) 및 어학 성적으로 설계 엔지니어로서의 학업 충실도를 입증할 수 있습니다.';
        } else {
          cardPrefBadgeText = '설계 포트폴리오 추천';
          cardPrefBadgeClass = 'bg-ink-100 text-ink-600 border-ink-200';
          cardPrefDescText = '캡스톤 디자인 과제나 구조/지반/수자원 해석 보고서를 포트폴리오로 정리하세요.';
        }

        actBadgeText = isEligible ? '설계 포트폴리오 완성' : '토목기사 및 전공 툴 습득';
        actDescText = isEligible
          ? '자격 요건이 충족되었으므로 CAD 도면 작성 및 구조해석 결과물을 포트폴리오로 제작하세요.'
          : '기사 자격증과 함께 AutoCAD 및 전공 설계 프로그램을 학습하세요.';
        examDescText = '설계 트랙: 서류전형(학점/프로젝트 포트폴리오) → 기술 면접(전공 심화 질의) → 임원 면접.';

      } else if (track === 'public') {
        const hasLic = hasCivilEng || isRecognizedEng;
        const hasLang = hasToeic;
        isEligible = hasLic && hasLang;
        hasBonus = (selHistVal === 'lv1' || selHistVal === 'lv2') || hasCom;

        if (isEligible) {
          tierBadgeText = '🟢 확인 가능 요건 충족';
          tierBadgeClass = 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40';
          statusSummaryText = '공기업 토목직 트랙의 필수 지원 자격(기사자격 + 어학성적)을 충족하셨습니다!';
          statusSummaryClass = 'text-xs text-emerald-400 font-medium mb-2';
          elBadgeText = '대표 지원요건 확인';
          elBadgeClass = 'bg-emerald-50 text-emerald-700 border-emerald-200';
          elDescHtml = '<p class="text-ink-800 font-bold">기사 자격증 및 공인어학 성적 기준을 충족했습니다.</p><p class="text-xs text-ink-500 mt-1">주요 공기업(도공, LH, 철도 등) 지원 자격에 부합합니다.</p>';
        } else {
          tierBadgeText = '🟡 보완 필요';
          tierBadgeClass = 'bg-amber-500/20 text-amber-300 border border-amber-500/40';
          statusSummaryText = '공기업 지원을 위해 기사 자격증 및 공인어학(TOEIC) 성적 완성이 필요합니다.';
          statusSummaryClass = 'text-xs text-amber-300 font-medium mb-2';
          elBadgeText = '필수요건 보완 필요';
          elBadgeClass = 'bg-amber-50 text-amber-700 border-amber-200';
          const missing = [];
          if (!hasLic) missing.push('토목/안전 기사 자격증');
          if (!hasLang) missing.push('공인어학성적(TOEIC 등)');
          elDescHtml = `<p class="text-ink-800 font-bold">${missing.join(' 및 ')} 확보가 필요합니다.</p><p class="text-xs text-ink-500 mt-1">공기업 지원 자격을 먼저 완성하세요.</p>`;
        }

        if (hasBonus) {
          cardPrefBadgeText = '서류 가산점 확보';
          cardPrefBadgeClass = 'bg-purple-50 text-purple-700 border-purple-200';
          cardPrefDescText = '한국사 1~2급 또는 컴활 1급 보유로 공기업 서류전형 가산점을 확보하셨습니다.';
        } else {
          cardPrefBadgeText = '가산점 추가 가능';
          cardPrefBadgeClass = 'bg-ink-100 text-ink-600 border-ink-200';
          cardPrefDescText = '한국사능력검정 1~2급, 컴퓨터활용능력 1급 취득 시 서류 가산점을 추가로 얻을 수 있습니다.';
        }

        actBadgeText = isEligible ? 'NCS 및 전공 필기 집중' : '기사 및 어학 조기 마감';
        actDescText = isEligible
          ? '필수 지원 요건이 확인되었으므로 NCS 직업기초능력평가와 전공 필기시험(토목기사 과목) 문제풀이에 집중하세요.'
          : '서류 자격을 충족할 수 있도록 기사 취득과 토익 점수 취득 일정을 최우선으로 잡으세요.';
        examDescText = '공기업 전형: 서류전형(자격+어학+가산점) → 필기전형(NCS 직업기초 + 직무수행 전공) → 직무/인성 면접.';

      } else if (track === 'civil_service') {
        const is7 = (civilSub === 'nat_7' || civilSub === 'loc_7' || compKey === 'molit_7' || compKey === 'seoul_7');
        if (is7) {
          const hasLang = hasToeic;
          const hasHist = (selHistVal === 'lv1' || selHistVal === 'lv2');
          isEligible = hasLang && hasHist;
          const hasEngBonus = hasCivilEng || isRecognizedEng;
          const hasIndBonus = isRecognizedInd;
          hasBonus = hasEngBonus || hasIndBonus;
          hasPref = false; // 공무원 7급 공개경쟁채용은 대학 학점 등 비공식 우대조건 없음

          if (isEligible) {
            tierBadgeText = '🟢 1차 PSAT 응시요건 충족';
            tierBadgeClass = 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40';
            statusSummaryText = '7급 토목직 1차 검정제 요건(영어 검정능력평가 + 한국사 2급 이상)을 충족하셨습니다!';
            statusSummaryClass = 'text-xs text-emerald-400 font-medium mb-2';
            elBadgeText = '1차 사전검정요건 충족';
            elBadgeClass = 'bg-emerald-50 text-emerald-700 border-emerald-200';
            elDescHtml = '<p class="text-ink-800 font-bold">영어 대체점수 및 한국사 2급 이상을 확보했습니다.</p><p class="text-xs text-ink-500 mt-1">1차 PSAT(공직적격성평가) 응시자격을 완료했습니다. (※ 제1차시험 전일까지 성적이 공식 발표되어 유효하고 정해진 기한 내에 정상 등록되어야 최종 인정)</p>';
          } else {
            tierBadgeText = '🟡 응시요건 보완 필요';
            tierBadgeClass = 'bg-amber-500/20 text-amber-300 border border-amber-500/40';
            statusSummaryText = '7급 공무원 1차 응시를 위한 영어 성적(TOEIC 700점 등) 및 한능검 2급 이상 취득이 필요합니다.';
            statusSummaryClass = 'text-xs text-amber-300 font-medium mb-2';
            elBadgeText = '사전검정요건 보완 필요';
            elBadgeClass = 'bg-amber-50 text-amber-700 border-amber-200';
            const missing = [];
            if (!hasLang) missing.push('영어 대체점수(TOEIC 700+ 등)');
            if (!hasHist) {
              if (selHistVal === 'lv3') missing.push('한국사능력검정 2급 이상(현재 3급 보유: 2급 이상 승급 필요)');
              else missing.push('한국사능력검정 2급 이상');
            }
            elDescHtml = `<p class="text-ink-800 font-bold">${missing.join(' 및 ')} 확보가 필요합니다.</p><p class="text-xs text-ink-500 mt-1">검정시험 기준점수·등급과 제1차시험 전일까지 발표되는 성적 발표일·공식 등록기한을 사전 확인하세요.</p>`;
          }

          if (hasEngBonus) {
            cardPrefBadgeText = '2차 전문과목 가산점 (기사 5%)';
            cardPrefBadgeClass = 'bg-purple-50 text-purple-700 border-purple-200';
            cardPrefDescText = (civilSub === 'loc_7')
              ? '토목기사 보유로 2026년 지방직 7급 지필 5과목 시험 만점의 5% 가산점을 받습니다.'
              : '토목기사 보유로 국가직 7급 2차 전문 4과목(물리학개론, 응용역학, 수리수문학, 토질역학) 만점의 5% 가산점을 받습니다.';
          } else if (hasIndBonus) {
            cardPrefBadgeText = '2차 전문과목 가산점 (산업기사 3%)';
            cardPrefBadgeClass = 'bg-purple-50 text-purple-700 border-purple-200';
            cardPrefDescText = '토목/건재 산업기사 보유로 7급 2차 전문과목 만점의 3% 가산점을 받습니다 (기사 취득 시 5%로 상향 가능).';
          } else {
            cardPrefBadgeText = '2차 가산점 미확보 (기사 5% / 산업기사 3%)';
            cardPrefBadgeClass = 'bg-ink-100 text-ink-600 border-ink-200';
            cardPrefDescText = '7급 토목직에서도 기사 5%(산업기사 3%) 가산점이 당락에 큰 영향을 미치므로 기사 자격 취득을 권장합니다.';
          }

          actBadgeText = isEligible ? 'PSAT 및 2차 전공 집중' : '영어·한국사 사전 성적 마감';
          actDescText = isEligible
            ? '사전 검정요건이 완료되었으므로 언어논리·자료해석·상황판단 PSAT 모의고사와 2차 4과목 기본이론 정립에 집중하세요.'
            : '토익 700점과 한능검 2급을 최우선으로 완료하여 수험 리스크를 제거하세요.';
          examDescText = '7급 토목직: 1차 PSAT(언어논리, 자료해석, 상황판단) → 2차 전문과목(응용역학, 수리학, 토질역학, 철근콘크리트) → 3차 면접.';

        } else {
          // 9급 토목직: 서울시, 지방직, 국가직
          hasBonus = hasCivilEng || isRecognizedEng || isRecognizedInd;
          isEligible = true;
          hasPref = false; // 공무원 9급 공개경쟁채용은 대학 학점 등 비공식 우대조건 없음

          tierBadgeText = hasBonus ? '🟢 법정 가산점 확보 5%' : '🟡 가산점 미보유 (0%)';
          tierBadgeClass = hasBonus ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40' : 'bg-amber-500/20 text-amber-300 border border-amber-500/40';
          statusSummaryText = hasBonus
            ? '공무원 9급 토목직 합격에 결정적인 법정 직렬 가산점(토목/안전 기사 5%)을 확보하셨습니다!'
            : '9급 토목직은 합격자 대다수가 기사 가산점(5%)을 보유하므로 가산점 확보가 매우 중요합니다.';
          statusSummaryClass = hasBonus ? 'text-xs text-emerald-400 font-medium mb-2' : 'text-xs text-amber-300 font-medium mb-2';

          elBadgeText = hasBonus ? '법정 가산점 확보 (5%)' : '가산점 미보유 (0%)';
          elBadgeClass = hasBonus ? 'bg-emerald-50 text-emerald-700 border-emerald-200' : 'bg-amber-50 text-amber-700 border-amber-200';
          const gen9LawLinkHtml = '<p class="text-xs text-ink-600 mt-1.5 pt-1.5 border-t border-ink-200/60">• <strong>최종합격 결정 기준:</strong> 1·2차 필기(필기 성적+법정 가산점) 합격자 선발 후 <strong>3차 면접시험 평정</strong>을 거쳐 최종합격자를 결정합니다 (<a href="https://www.law.go.kr/lsLinkCommonInfo.do?lsJoLnkSeq=1019351471" target="_blank" rel="noopener noreferrer" class="text-brand-600 hover:underline font-bold">[공식 최종합격 결정 기준(지방공무원 임용령 제50조의3)] ↗</a>).</p>';
          elDescHtml = (hasBonus
            ? '<p class="text-ink-800 font-bold">기사 자격증 5% 가산점 적용 대상입니다.</p><p class="text-xs text-ink-500 mt-1">공무원 시험에서 5점은 평균 1문항 이상의 절대적인 경쟁력입니다.</p>'
            : '<p class="text-ink-800 font-bold">자격증 미보유 상태입니다.</p><p class="text-xs text-ink-500 mt-1">토목기사 또는 건설안전기사 취득 시 각 과목 만점의 5% 가산점을 받습니다.</p>') + gen9LawLinkHtml;

          cardPrefBadgeText = '서류 우대 없음 (필기 선발)';
          cardPrefBadgeClass = 'bg-ink-700 text-slate-300 border border-ink-600';
          cardPrefDescText = '공무원 9급 공개경쟁채용은 대학 학점·어학 등 비공식 서류 우대조건은 반영되지 않으며, 1·2차 필기시험(필기 성적+법정 가산점) 합격자 선발 후 3차 면접시험 평정(지방공무원 임용령 제50조의3 등 공식 최종합격 결정 기준)을 거쳐 최종합격자가 결정됩니다.';

          actBadgeText = hasBonus ? '응용역학·토목설계 기출 회독 & 면접 준비' : '토목기사 필기 병행 준비';
          actDescText = hasBonus
            ? '가산점을 이미 확보했으므로 국어·영어·한국사 공통과목과 응용역학개론, 토목설계 전공 2과목 기출 5개년 회독 및 3차 면접 준비에 전념하세요.'
            : '자격증 없이 필기만으로 5점을 극복하기는 매우 어려우므로 기사 취득과 공무원 전공 기출 병행을 권장합니다.';
          examDescText = '9급 토목직 전형: 1·2차 병합 필기시험(국어, 영어, 한국사, 응용역학개론, 토목설계 5과목 · 과목당 20문항 총 100문항, 110분 + 법정 가산점) → 3차 면접시험(최종합격 결정).';
        }

      } else if (track === 'safety') {
        isEligible = hasSafety;
        needsVerify = true;
        hasPref = hasSpeaking || hasIntern || hasGpa;
        const safetyLawLinksHtml = '<div class="mt-2 pt-1.5 border-t border-ink-200/60 flex flex-wrap gap-3 text-[11px] font-bold">' +
          '<a href="https://www.law.go.kr/LSW/lsInfoP.do?ancYnChk=0&lsId=003786" target="_blank" rel="noopener noreferrer" class="text-brand-600 hover:underline">[산안법 시행령(별표 4) 법령] ↗</a>' +
          '<a href="https://law.go.kr/lbook/lbFileDownload.do?flExt=pdf&lbookConflSeq=100139&lbookSeq=100665" target="_blank" rel="noopener noreferrer" class="text-brand-600 hover:underline">[안전관리자 자격 기준(PDF)] ↗</a>' +
          '<a href="https://www.law.go.kr/LSW/flDownload.do?bylClsCd=110201&flSeq=159691383&gubun=" target="_blank" rel="noopener noreferrer" class="text-brand-600 hover:underline">[진단기관 등록기준·기술인력(시설물안전법 시행령 별표 11)] ↗</a>' +
          '</div>';

        if (hasSafety && hasCivilEng) {
          tierBadgeText = '🟢 안전관리자 자격 확인 · 🟡 진단기관 등록기준 추가 확인';
          tierBadgeClass = 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40';
          statusSummaryText = `${safetyCertName} 및 토목기사 보유: 안전관리자 선임 자격(산안법 시행령 별표 4)은 확인되나, 시설물 진단기관 기술인력(시설물안전법 시행령 별표 11 기관 등록기준)은 등록 분야·기술등급·법정 교육 등 추가 조건을 별도 확인해야 합니다.`;
          statusSummaryClass = 'text-xs text-emerald-400 font-medium mb-2';
          elBadgeText = '안전관리자 가능 / 진단 등록기준 확인';
          elBadgeClass = 'bg-emerald-50 text-emerald-700 border-emerald-200';
          elDescHtml = `<p class="text-ink-800 font-bold">${safetyCertName} + 토목기사 보유 (직무별 법정 추가 조건 구분 확인 필수)</p>` +
            '<p class="text-xs text-ink-500 mt-1">• <strong>안전관리자 선임(산안법 시행령 별표 4):</strong> 안전기사 보유로 법정 선임 자격 기준에 해당하나 사업장 업종·규모별 선임 기준을 확인하세요.<br>• <strong>안전진단전문기관 등록기준 기술인력(시설물안전법 시행령 별표 11):</strong> 자격증만으로 자동 충족되지 않으며, 해당 기관의 <strong>등록 분야(교량·터널, 수리시설, 항만, 건축 등), 건설기술인 기술등급, 정밀안전진단 법정 교육 이수</strong> 등 추가 조건을 확인해야 합니다.</p>' + safetyLawLinksHtml;
        } else if (hasSafety && !hasCivilEng) {
          tierBadgeText = '🟢 안전관리자 자격 확인 · 🟡 진단기관 등록기준 별도 확인';
          tierBadgeClass = 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40';
          statusSummaryText = `${safetyCertName} 보유: 안전관리자 선임 자격(산안법 시행령 별표 4)에는 해당하나, 시설물 안전진단전문기관 기술인력(시설물안전법 시행령 별표 11 기관 등록기준) 지원 시에는 토목 관련 자격·등록 분야·건설기술인 기술등급·법정 교육 등 추가 조건을 별도 확인해야 합니다.`;
          statusSummaryClass = 'text-xs text-emerald-400 font-medium mb-2';
          elBadgeText = '안전관리자 가능 / 진단 별도 확인';
          elBadgeClass = 'bg-emerald-50 text-emerald-700 border-emerald-200';
          elDescHtml = `<p class="text-ink-800 font-bold">${safetyCertName} 보유 (안전관리자 선임 가능 · 시설물 진단은 별도 요건 확인 필요)</p>` +
            `<p class="text-xs text-ink-500 mt-1">• <strong>안전관리자 선임(산안법 시행령 별표 4):</strong> ${safetyCertName} 보유로 안전관리자 법정 선임 자격에 해당합니다.<br>• <strong>안전진단전문기관 등록기준 기술인력(시설물안전법 시행령 별표 11):</strong> 토목 분야 진단기관은 토목기사 등 관련 건설기술인 자격과 <strong>해당 등록 분야(교량·터널/수리/항만 등), 기술등급, 법정 안전진단 교육 이수</strong> 요건을 별도로 요구하므로 추가 확인이 필요합니다.</p>` + safetyLawLinksHtml;
        } else if (!hasSafety && hasCivilEng) {
          tierBadgeText = '🟡 입력 정보로는 확인되지 않음 (안전관리자 타 경로·진단 등록기준 확인)';
          tierBadgeClass = 'bg-amber-500/20 text-amber-300 border border-amber-500/40';
          statusSummaryText = '현재 선택된 항목(토목기사 단독)만으로는 안전관리자 선임 자격이 입력 정보로는 확인되지 않으며(안전 관련 학위·실무경력 등 산안법 시행령 별표 4의 다른 인정 경로는 별도 확인 필요), 시설물 진단기관 기술인력(시설물안전법 시행령 별표 11 기관 등록기준)도 등록 분야·기술등급·법정 교육 등 추가 조건을 확인해야 합니다.';
          statusSummaryClass = 'text-xs text-amber-300 font-medium mb-2';
          elBadgeText = '입력 정보로는 확인되지 않음';
          elBadgeClass = 'bg-amber-50 text-amber-700 border-amber-200';
          elDescHtml = '<p class="text-ink-800 font-bold">입력 정보로는 확인되지 않음 (안전관리자 타 인정 경로 및 진단기관 등록기준 별도 확인 필요)</p>' +
            '<p class="text-xs text-ink-500 mt-1">• <strong>안전관리자 선임(산안법 시행령 별표 4):</strong> 안전기사를 선택하지 않아 <strong>입력 정보로는 확인되지 않음</strong> 상태입니다. 토목기사만으로는 선임 자격이 직접 확인되지 않으나, 안전공학 등 <strong>안전 관련 학위 취득, 산업기사+실무경력, 건설기술인 실무경력+양성교육</strong> 등 다른 법정 인정 경로 해당 여부를 확인하세요.<br>• <strong>안전진단전문기관 등록기준 기술인력(시설물안전법 시행령 별표 11):</strong> 토목기사 자격만으로 요건이 자동 완결되지 않으며, <strong>해당 등록 분야(교량·터널, 수리시설, 항만 등), 건설기술인 기술등급, 정밀안전진단 법정 교육 이수</strong> 등 추가 조건을 반드시 확인해야 합니다.</p>' + safetyLawLinksHtml;
        } else {
          tierBadgeText = '🟡 입력 정보로는 확인되지 않음 (직무별 법정 자격·인정 경로 확인 필요)';
          tierBadgeClass = 'bg-amber-500/20 text-amber-300 border border-amber-500/40';
          statusSummaryText = '현재 선택된 자격증 정보가 없어 안전관리자 선임 자격 및 진단기관 기술인력 해당 여부가 입력 정보로는 확인되지 않습니다. 안전 관련 학위 등 다른 인정 경로(산안법 시행령 별표 4) 또는 진단기관 등록기준(시설물안전법 시행령 별표 11)을 확인하세요.';
          statusSummaryClass = 'text-xs text-amber-300 font-medium mb-2';
          elBadgeText = '입력 정보로는 확인되지 않음';
          elBadgeClass = 'bg-amber-50 text-amber-700 border-amber-200';
          elDescHtml = '<p class="text-ink-800 font-bold">입력 정보로는 확인되지 않음 (안전 관련 학위 등 타 인정 경로 및 직무별 등록기준 확인 필요)</p>' +
            '<p class="text-xs text-ink-500 mt-1">• <strong>안전관리자 선임(산안법 시행령 별표 4):</strong> 건설안전·산업안전기사 미선택 시 <strong>입력 정보로는 확인되지 않음</strong>으로 표시됩니다(안전 관련 학위 취득, 산업기사+실무경력 등 다른 법정 인정 경로 해당 시 선임 가능).<br>• <strong>안전진단전문기관 등록기준 기술인력(시설물안전법 시행령 별표 11):</strong> 토목기사 등 관련 자격 및 <strong>해당 등록 분야·기술등급·법정 교육</strong> 조건 확인 필요</p>' + safetyLawLinksHtml;
        }

        if (hasPref) {
          cardPrefBadgeText = '직무/실무 우대 확보';
          cardPrefBadgeClass = 'bg-purple-50 text-purple-700 border-purple-200';
          cardPrefDescText = '어학 성적, 현장실습 경험 등을 갖추어 대형 건설사 안전팀 및 공공기관 안전처 지원에 유리합니다.';
        } else {
          cardPrefBadgeText = '안전·진단 법령 및 등록기준 숙지 권장';
          cardPrefBadgeClass = 'bg-ink-100 text-ink-600 border-ink-200';
          cardPrefDescText = '안전관리자는 산업안전보건법 시행령 [별표 4]를, 시설물 진단은 시설물안전법 시행령 [별표 11](안전진단전문기관 등록기준·기술인력)을 구분해 숙지하세요.';
        }

        actBadgeText = hasSafety ? (hasCivilEng ? '직무별 추가 법정조건 대조 & 실무면접 대비' : '시설물진단 희망 시 토목기사·기술등급 확인') : (hasCivilEng ? '안전관리자 인정경로·안전기사 확인 & 진단 등록기준 대조' : '안전관리자 자격 기준·진단 등록기준 확인');
        actDescText = hasSafety
          ? '안전관리자 선임 자격은 확인되나, 시설물 진단기관 지원 시에는 해당 등록 분야·건설기술인 기술등급·법정 교육 요건(시설물안전법 시행령 별표 11)을 공고문과 법령 별표에서 추가로 대조하세요.'
          : (hasCivilEng
              ? '입력된 정보(토목기사)만으로는 안전관리자 선임 자격이 확인되지 않으므로 안전 관련 학위 등 다른 인정 경로(산안법 시행령 별표 4) 또는 안전기사 취득을 검토하고, 진단기관 지원 시에는 별표 11의 등록 분야·기술등급·교육 조건을 확인하세요.'
              : '안전관리자 자격 기준(산안법 시행령 별표 4: 안전기사 또는 안전 관련 학위 등)과 안전진단전문기관 등록기준(시설물안전법 시행령 별표 11: 토목기사 등 기술인력 기준) 중 목표 직무의 요건을 먼저 확인하세요.');
        examDescText = '안전·진단 트랙: 서류전형(안전관리자 선임 자격[산안법 시행령 별표 4] vs 진단기관 등록기준 기술인력[시설물안전법 시행령 별표 11: 분야·기술등급·교육] 구분 심사) → 인적성 → 직무면접.';

      } else {
        // track === 'all'
        isEligible = hasCivilEng || isRecognizedEng;
        tierBadgeText = isEligible ? '🟢 토목 핵심 역량 확인' : '🟡 핵심 요건 준비 권장';
        tierBadgeClass = isEligible ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40' : 'bg-amber-500/20 text-amber-300 border border-amber-500/40';
        statusSummaryText = isEligible
          ? '토목 전공의 핵심 자격증을 보유하고 계십니다. 상단에서 목표 기업 또는 트랙을 선택해 맞춤 분석을 확인하세요.'
          : '토목 전공 취업 준비를 위해 토목기사 및 어학성적 취득을 우선적으로 권장합니다.';
        statusSummaryClass = isEligible ? 'text-xs text-emerald-400 font-medium mb-2' : 'text-xs text-amber-300 font-medium mb-2';

        elBadgeText = isEligible ? '토목 핵심역량 충족' : '기본역량 보완 권장';
        elBadgeClass = isEligible ? 'bg-emerald-50 text-emerald-700 border-emerald-200' : 'bg-amber-50 text-amber-700 border-amber-200';
        elDescHtml = isEligible
          ? '<p class="text-ink-800 font-bold">토목 직무 핵심 자격을 보유하고 있습니다.</p><p class="text-xs text-ink-500 mt-1">상단에서 관심 트랙(시공, 설계, 공기업, 공무원 등)을 선택해 세부 요건을 점검하세요.</p>'
          : '<p class="text-ink-800 font-bold">기본 스펙 준비 단계입니다.</p><p class="text-xs text-ink-500 mt-1">토목기사 및 공인어학 성적을 조기에 확보하는 것을 권장합니다.</p>';

        cardPrefBadgeText = '전체 요건 종합';
        cardPrefBadgeClass = 'bg-ink-100 text-ink-600 border-ink-200';
        cardPrefDescText = '목표 직무에 따라 우대 조건(어학 말하기, 전공 툴, 한국사 등)이 상이하므로 상단 트랙 필터를 활용하세요.';

        actBadgeText = isEligible ? '세부 목표 기업 선택' : '핵심 스펙 완성 계획';
        actDescText = isEligible
          ? '관심 있는 진로 트랙이나 기업을 선택하면 더 구체적인 맞춤형 필기/서류 합격 가이드가 제공됩니다.'
          : '토목기사와 어학 점수 취득을 1순위 과제로 삼아 집중 준비하세요.';
        examDescText = '트랙별 전형 방식 안내: 상단 필터에서 시공, 설계, 공기업, 공무원을 클릭하면 직무별 필기 및 면접 구성이 맞춤 표시됩니다.';
      }
    }

    return {
      isEligible,
      hasBonus,
      hasPref,
      needsVerify,
      isPrivateCompany,
      tierBadgeText,
      tierBadgeClass,
      statusSummaryText,
      statusSummaryClass,
      elBadgeText,
      elBadgeClass,
      elDescHtml,
      cardPrefBadgeText,
      cardPrefBadgeClass,
      cardPrefDescText,
      actBadgeText,
      actDescText,
      examDescText
    };
  }
  window.evaluateApplication = evaluateApplication;

  function calculateScore() {
    const track = window.currentSpecTrack || 'all';
    const civilSub = window.currentCivilSubTrack || 'nat_9';

    const profile = (typeof getSpecChecklistProfile === 'function')
      ? getSpecChecklistProfile()
      : {
          civilEngState: 'none',
          hasCivilEng: false,
          safetyType: 'none',
          hasSafety: false,
          addLicVal: 'none',
          hasToeic: false,
          hasSpeaking: false,
          selHistVal: 'none',
          hasCom: false,
          hasGpa: false,
          hasTool: false,
          hasIntern: false,
          isRecognizedEng: false,
          isRecognizedInd: false
        };
    const {
      hasCivilEng,
      civilEngState,
      hasSafety,
      safetyType,
      addLicVal,
      hasToeic,
      hasSpeaking,
      selHistVal,
      hasCom,
      hasGpa,
      hasTool,
      hasIntern,
      isRecognizedEng,
      isRecognizedInd
    } = profile;

    let score = 0;
    let checkedCheckboxes = 0;
    let validCount = 0;
    const is7 = civilSub.includes('7');

    if (track === 'construction') {
      if (hasCivilEng) { score += 35; validCount++; }
      if (hasSpeaking) { score += 25; validCount++; }
      else if (hasToeic) { score += 15; validCount++; }
      if (hasSafety) { score += 20; validCount++; }
      if (hasIntern) { score += 10; validCount++; }
      if (hasGpa) { score += 10; validCount++; }
    } else if (track === 'consulting') {
      if (hasCivilEng) { score += 35; validCount++; }
      if (hasGpa) { score += 25; validCount++; }
      if (hasTool) { score += 20; validCount++; }
      if (hasToeic || hasSpeaking) { score += 10; validCount++; }
      if (hasIntern) { score += 10; validCount++; }
    } else if (track === 'public') {
      if (hasCivilEng) { score += 35; validCount++; }
      if (hasToeic) { score += 25; validCount++; }
      if (hasSafety || isRecognizedEng || isRecognizedInd) { score += 10; validCount++; }
      if (selHistVal === 'lv1' || selHistVal === 'lv2') { score += 10; validCount++; }
      else if (selHistVal === 'lv3') { score += 5; validCount++; }
      if (hasCom) { score += 10; validCount++; }
      if (hasSpeaking) { score += 10; validCount++; }
    } else if (track === 'civil_service') {
      if (!is7) {
        if (hasCivilEng || isRecognizedEng) { score += 40; validCount++; }
        else if (isRecognizedInd) { score += 25; validCount++; }
        if (selHistVal === 'lv1' || selHistVal === 'lv2' || selHistVal === 'lv3') { score += 20; validCount++; }
        if (hasGpa) { score += 20; validCount++; }
        if (hasToeic || hasSpeaking) { score += 20; validCount++; }
      } else {
        if (hasToeic) { score += 25; validCount++; }
        if (selHistVal === 'lv1' || selHistVal === 'lv2') { score += 25; validCount++; }
        if (hasCivilEng || isRecognizedEng || isRecognizedInd) { score += 60; validCount++; }
        if (hasGpa) { score += 20; validCount++; }
      }
    } else if (track === 'safety') {
      if (hasSafety) { score += 40; validCount++; }
      if (hasCivilEng) { score += 25; validCount++; }
      if (hasSpeaking) { score += 15; validCount++; }
      if (hasIntern) { score += 10; validCount++; }
      if (hasGpa) { score += 10; validCount++; }
    } else {
      if (hasCivilEng) { score += 30; validCount++; }
      if (hasToeic) { score += 15; validCount++; }
      if (hasSpeaking) { score += 15; validCount++; }
      if (hasSafety) { score += 15; validCount++; }
      if (selHistVal !== 'none') { score += 10; validCount++; }
      if (hasCom) { score += 10; validCount++; }
      if (hasGpa) { score += 10; validCount++; }
      if (hasTool) { score += 10; validCount++; }
      if (hasIntern) { score += 10; validCount++; }
      if (isRecognizedEng || isRecognizedInd) { score += 10; validCount++; }
    }

    if (hasCivilEng) checkedCheckboxes++;
    if (hasSafety) checkedCheckboxes++;
    if (hasToeic) checkedCheckboxes++;
    if (hasSpeaking) checkedCheckboxes++;
    if (hasCom) checkedCheckboxes++;
    if (hasGpa) checkedCheckboxes++;
    if (hasTool) checkedCheckboxes++;
    if (hasIntern) checkedCheckboxes++;
    if (selHistVal !== 'none') checkedCheckboxes++;
    if (addLicVal !== 'none' && profile.addLicGrade !== 'need_reselect') checkedCheckboxes++;

    score = Math.min(100, Math.round(score));

    const totalEl = document.getElementById('spec-score-total');
    const barEl = document.getElementById('spec-score-bar');
    const tierBadge = document.getElementById('tier-verdict-badge');
    const prefBadge = document.getElementById('tier-pref-badge');
    const statusSummary = document.getElementById('track-status-summary');
    const compSelector = document.getElementById('target_company_selector');
    let compKey = compSelector ? compSelector.value : '';

    // [v10.0] 트랙·세부전형과 목표 기관 선택값이 어긋나지 않도록 양방향 동기화 확인
    if (track === 'civil_service') {
      const compToSub = { nat_9: 'nat_9', seoul_9: 'loc_9', molit_7: 'nat_7', loc_7: 'loc_7', seoul_7: 'loc_7' };
      const subMap = { nat_9: 'nat_9', loc_9: 'seoul_9', seoul_9: 'seoul_9', nat_7: 'molit_7', molit_7: 'molit_7', loc_7: 'loc_7', seoul_7: 'loc_7' };
      const mappedKey = subMap[civilSub];
      if (mappedKey && compKey !== mappedKey) {
        if (compToSub[compKey]) {
          window.currentCivilSubTrack = compToSub[compKey];
        } else {
          compKey = mappedKey;
          if (compSelector) compSelector.value = mappedKey;
        }
      }
    }
    const effectiveCivilSub = window.currentCivilSubTrack || civilSub;

    if (totalEl) totalEl.innerText = score;
    if (barEl) barEl.style.width = score + '%';

    // [v10.0] 결과 상단 '현재 판정 기준' 및 '자격·어학 인정 기준일' 배지 고정 표시 업데이트
    const targetBadgeEl = document.getElementById('current-eval-target-badge');
    const cutoffInfoEl = document.getElementById('current-eval-cutoff-info');
    const rulesDb = (typeof RECRUIT_RULES !== 'undefined') ? RECRUIT_RULES : (window.RECRUIT_RULES || {});
    const targetDb = (typeof TARGET_COMPANY_DB !== 'undefined') ? TARGET_COMPANY_DB : (window.TARGET_COMPANY_DB || {});
    const activeRule = rulesDb[compKey];
    const activeComp = targetDb[compKey];
    if (targetBadgeEl) {
      if (activeRule) {
        targetBadgeEl.innerText = `${activeRule.year || '2026'}년 ${activeRule.name} — ${activeRule.series || ''}`;
      } else if (activeComp) {
        targetBadgeEl.innerText = activeComp.name;
      } else {
        targetBadgeEl.innerText = '전체 공통 종합 기준';
      }
    }
    if (cutoffInfoEl) {
      if (activeRule && activeRule.cutoffInfo) {
        cutoffInfoEl.innerText = activeRule.cutoffInfo;
      } else if (activeComp && activeComp.date) {
        cutoffInfoEl.innerText = '기준 확인: ' + activeComp.date;
      } else {
        cutoffInfoEl.innerText = '자격·어학 인정 기준일: 지원 기관 공고문 마감일 확인 필수';
      }
    }

    // [v9.1 Single-Computation Architecture]
    // evaluateApplication computes the single canonical verdict for upper and lower cards
    const verdict = evaluateApplication(profile, compKey, track, effectiveCivilSub);

    if (tierBadge) {
      tierBadge.className = `px-3 py-1.5 rounded-xl font-bold text-xs sm:text-sm ${verdict.tierBadgeClass}`;
      tierBadge.innerHTML = verdict.tierBadgeText;
    }

    // [v16 Fix] 회차 접수 상태 배지를 선택된 목표 기관/공고의 실제 상태로 동적 업데이트
    const roundBadgeEl = document.getElementById('round-availability-badge');
    if (roundBadgeEl && verdict.roundAvailabilityText) {
      roundBadgeEl.className = `px-2.5 py-1 rounded-lg text-xs sm:text-sm font-black ${verdict.roundAvailabilityClass || ''}`;
      roundBadgeEl.innerText = verdict.roundAvailabilityText;
    }

    if (prefBadge) {
      if (verdict.hasPref) {
        prefBadge.classList.remove('hidden');
        prefBadge.innerText = '🟣 우대조건 해당';
      } else {
        prefBadge.classList.add('hidden');
      }
    }

    if (statusSummary) {
      statusSummary.className = verdict.statusSummaryClass;
      statusSummary.innerText = verdict.statusSummaryText;
    }

    // Dynamic Readiness & Advice Cards (Pure presentation renderer)
    evaluateSpecReadiness(track, effectiveCivilSub, profile, compKey, verdict);

    // Save checklist state to safeStorage (Skip if app is resetting data or booting)
    try {
      if (window._isAppResetting || window._isAppBooting) return;
      const checkedIds = [];
      const specChks = document.querySelectorAll('.spec-chk');
      if (specChks && specChks.forEach) {
        specChks.forEach(c => {
          if (c.checked && c.id) checkedIds.push(c.id);
        });
        safeStorage.setItem('civil_nav_specs', JSON.stringify(checkedIds));
      }
      const selHistEl = document.getElementById('sel_history') || document.getElementById('sel_hist_grade');
      const selAddLicEl = document.getElementById('sel_add_license') || document.getElementById('sel_add_lic');
      const selCivilEngStateEl = document.getElementById('sel_civil_eng_state');
      const selSafetyTypeEl = document.getElementById('sel_safety_type');

      if (selHistEl) safeStorage.setItem('civil_nav_history', selHistEl.value);
      if (selAddLicEl && selAddLicEl.value && selAddLicEl.value !== 'legacy_need_reselect') {
        safeStorage.setItem('civil_nav_add_lic', selAddLicEl.value);
      }
      if (selCivilEngStateEl) safeStorage.setItem('civil_nav_ce_state', selCivilEngStateEl.value);
      if (selSafetyTypeEl) safeStorage.setItem('civil_nav_safety_type', selSafetyTypeEl.value);
      const selComEl = document.getElementById('sel_com');
      if (selComEl) safeStorage.setItem('civil_nav_com', selComEl.value);
      const selCutoffEl = document.getElementById('sel_cutoff_verify');
      if (selCutoffEl) {
        safeStorage.setItem('civil_nav_cutoff_verify', selCutoffEl.value);
        if (selCutoffEl.value === 'verified' && compSelector && compSelector.value) {
          window._cutoffVerifiedTargetKey = compSelector.value;
          safeStorage.setItem('civil_nav_cutoff_verify_target', compSelector.value);
        } else if (selCutoffEl.value !== 'verified') {
          window._cutoffVerifiedTargetKey = null;
          safeStorage.removeItem('civil_nav_cutoff_verify_target');
        }
      }
      if (compSelector && compSelector.value) {
        safeStorage.setItem('civil_nav_target_company', compSelector.value);
      }
      if (window.currentSpecTrack) {
        safeStorage.setItem('civil_nav_spec_track', window.currentSpecTrack);
      }
      if (window.currentCivilSubTrack) {
        safeStorage.setItem('civil_nav_civil_sub', window.currentCivilSubTrack);
      }
    } catch(e) {}
  }
  window.calculateScore = calculateScore;

  // Pure DOM Presentation Renderer for Lower Spec Cards
  /* ==========================================================================
   * [v24 TOSS REDESIGN] JS 업데이트: Toss 스타일 채용요건 점검 결과 렌더러
   * ========================================================================== */

// 1. 계획표 추가 여부 실시간 점검 함수
function checkPlannerTaskAddedStatus(taskText) {
  const btn = document.getElementById('btn-add-planner-task');
  const icon = document.getElementById('btn-add-planner-icon');
  const textEl = document.getElementById('btn-add-planner-text');
  const actionCard = document.getElementById('action-first-container');
  if (!btn || !textEl) return false;

  let customList = [];
  try {
    if (typeof safeStorage !== 'undefined' && safeStorage) {
      customList = JSON.parse(safeStorage.getItem('civil_nav_planner_custom') || '[]');
      customList = window.cnArr(customList);
    }
  } catch(e) {
    customList = [];
  }

  const cleanText = (taskText || '').trim();
  const isAlreadyAdded = customList.some(item => {
    const itemText = (typeof item === 'string' ? item : item.text || '').trim();
    return itemText && (itemText.includes(cleanText) || cleanText.includes(itemText));
  });

  if (isAlreadyAdded) {
    btn.className = 'w-full sm:w-auto inline-flex items-center justify-center gap-1.5 py-2.5 px-4 rounded-xl bg-slate-100 text-slate-500 font-bold text-xs sm:text-sm border border-slate-200 cursor-default whitespace-nowrap min-h-[44px]';
    textEl.innerText = '✓ 이번 주 계획에 추가됨';
    if (icon) icon.className = 'fa-solid fa-check text-xs text-emerald-600';
    if (actionCard) actionCard.classList.add('is-complete');
    return true;
  } else {
    btn.className = 'w-full sm:w-auto inline-flex items-center justify-center gap-1.5 py-2.5 px-4 rounded-xl bg-blue-600 hover:bg-blue-700 active:bg-blue-800 text-white font-bold text-xs sm:text-sm transition shadow-xs cursor-pointer whitespace-nowrap min-h-[44px]';
    textEl.innerText = '이번 주 계획에 추가';
    if (icon) icon.className = 'fa-solid fa-plus text-xs';
    if (actionCard) actionCard.classList.remove('is-complete');
    return false;
  }
}
window.checkPlannerTaskAddedStatus = checkPlannerTaskAddedStatus;

// 2. 단일 행동 버튼 클릭 시 실행
function handleWeeklyPlanAddAction() {
  const titleEl = document.getElementById('action-title');
  const descEl = document.getElementById('action-desc');
  const taskTitle = titleEl ? titleEl.innerText.trim() : '';
  const taskDesc = descEl ? descEl.innerText.trim() : '';

  const taskToAdd = taskTitle ? `[채용요건] ${taskTitle}` : (taskDesc || '목표 기관 필수 요건 보완');

  // 중복 여부 확인
  let customList = [];
  try {
    if (typeof safeStorage !== 'undefined' && safeStorage) {
      customList = JSON.parse(safeStorage.getItem('civil_nav_planner_custom') || '[]');
      customList = window.cnArr(customList);
    }
  } catch(e) {
    customList = [];
  }

  const exists = customList.some(item => {
    const itemText = (typeof item === 'string' ? item : item.text || '').trim();
    return itemText && itemText.includes(taskTitle);
  });

  if (exists) {
    if (typeof showToast === 'function') {
      showToast('이미 이번 주 계획에 등록되어 있습니다.');
    }
    return;
  }

  if (typeof applyTasksToPlanner === 'function') {
    applyTasksToPlanner([{ text: taskToAdd, source: '목표 채용요건 보완' }]);
  }

  checkPlannerTaskAddedStatus(taskTitle);

  if (typeof showToast === 'function') {
    showToast('이번 주 계획에 추가되었습니다! (내 계획 탭에서 확인)');
  }
}
window.handleWeeklyPlanAddAction = handleWeeklyPlanAddAction;

// 3. 업데이트된 evaluateSpecReadiness (Toss Clean Presentation)
function evaluateSpecReadiness(track, civilSub, s, compKey, verdict) {
  const elBadge = document.getElementById('eligibility-badge');
  const elDesc = document.getElementById('eligibility-desc');
  const prefBadge = document.getElementById('preferred-badge');
  const prefDesc = document.getElementById('preferred-desc');
  const actBadge = document.getElementById('action-badge');
  const actDesc = document.getElementById('action-desc');
  const actTitle = document.getElementById('action-title');
  const actDeadline = document.getElementById('action-deadline');
  const examDesc = document.getElementById('exam-desc');
  const examPrepBadge = document.getElementById('exam-prep-status-badge');
  const bonusBadge = document.getElementById('tier-bonus-badge');
  const verdictBadge = document.getElementById('tier-verdict-badge');
  const roundBadge = document.getElementById('round-availability-badge');

  const v = verdict || evaluateApplication(s, compKey, track, civilSub);

  // 1) 필수 지원 자격 칩 & 설명
  if (elBadge) {
    let chipCls = 'toss-chip toss-chip-neutral';
    let label = v.elBadgeText || '확인 필요';
    if (label.includes('충족') || label.includes('일치') || label.includes('완료') || label.includes('확인 완료')) {
      chipCls = 'toss-chip toss-chip-success';
    } else if (label.includes('보완') || label.includes('필요')) {
      chipCls = 'toss-chip toss-chip-warning';
    } else if (label.includes('우대')) {
      chipCls = 'toss-chip toss-chip-info';
    }
    elBadge.className = chipCls;
    elBadge.innerText = label;
  }
  if (elDesc) {
    elDesc.innerHTML = v.elDescHtml || '';
  }

  // 2) 가산점 · 우대 사항 칩 & 설명
  if (prefBadge) {
    let chipCls = 'toss-chip toss-chip-neutral';
    let label = v.cardPrefBadgeText || '대조 중';
    if (label.includes('우대') || label.includes('가점') || label.includes('확보')) {
      chipCls = 'toss-chip toss-chip-info';
    }
    prefBadge.className = chipCls;
    prefBadge.innerText = label;
  }
  if (prefDesc) {
    prefDesc.innerText = v.cardPrefDescText || '';
  }

  // 3) 지금 할 일 (Action Card) 제목 / 이유 / 기한 분리
  const rawTitle = (v.actBadgeText || '실천 과제 점검').trim();
  const rawDesc = (v.actDescText || '').trim();

  if (actTitle) {
    actTitle.innerText = rawTitle;
  }
  if (actBadge) {
    actBadge.innerText = v.isEligible ? '역량 강화' : '보완 필요';
  }
  if (actDesc) {
    actDesc.innerText = rawDesc;
  }
  if (actDeadline) {
    // 기한 파싱 (날짜, 회차 등이 포함되어 있는지 확인)
    const dateMatch = rawDesc.match(/(\d{4}년\s*\d{1,2}월\s*\d{1,2}일|\d{1,2}월\s*\d{1,2}일까지|\d{1,2}\.\d{1,2}|제\d+회[^)]*)/);
    if (dateMatch && compKey !== 'korail') {
      actDeadline.innerText = `기한: ${dateMatch[0]} 발표 및 제출 인정 기준 대조`;
    } else if (compKey === 'ex_corp') {
      actDeadline.innerText = '기한: 2026 하반기(9.22 접수마감) · 차기 채용공고 원서접수 마감일';
    } else if (compKey === 'korail') {
      actDeadline.innerText = '기한: 2027 상반기 공고(2월 계획)의 자격 인정 기준일 전';
    } else if (compKey === 'lh_corp') {
      actDeadline.innerText = '기한: 2026 하반기(9.29 17시 마감) · 차기 채용공고 원서접수 마감일';
    } else if (compKey === 'nat_9') {
      actDeadline.innerText = '기한: 2027.03.26(필기 전일)까지 발표된 성적 한함';
    } else {
      actDeadline.innerText = '기한: 원서접수 마감일 및 서류 제출 기준일';
    }
  }

  // 계획표 추가 상태 동기화
  checkPlannerTaskAddedStatus(rawTitle);

  // 4) 전형 과목 설명 & 상단 요약 배지
  if (examDesc) {
    examDesc.innerText = v.examDescText || '';
  }
  if (examPrepBadge) {
    if (track === 'civil_service') {
      examPrepBadge.className = 'toss-chip toss-chip-info';
      examPrepBadge.innerText = '4과목 필기 & 한능검';
    } else if (track === 'public') {
      examPrepBadge.className = 'toss-chip toss-chip-info';
      examPrepBadge.innerText = 'NCS 직업기초 & 전공';
    } else if (track === 'construction') {
      examPrepBadge.className = 'toss-chip toss-chip-info';
      examPrepBadge.innerText = '전공 구술 & 실무면접';
    } else if (track === 'consulting') {
      examPrepBadge.className = 'toss-chip toss-chip-info';
      examPrepBadge.innerText = '구조·지반역학 & 설계';
    } else if (track === 'safety') {
      examPrepBadge.className = 'toss-chip toss-chip-info';
      examPrepBadge.innerText = '안전관계법령 & 진단';
    } else {
      examPrepBadge.className = 'toss-chip toss-chip-neutral';
      examPrepBadge.innerText = '전형 과목 확인';
    }
  }

  // 5) 점검 요약 4대 상태 칩 클래스 정돈
  if (verdictBadge) {
    let chipCls = 'toss-chip toss-chip-neutral';
    let text = (v.tierBadgeText || '').replace(/[🟢🟡🔴⚪🟣]\s*/g, '');
    if (v.isEligible) {
      chipCls = 'toss-chip toss-chip-success';
    } else if (v.needsVerify || text.includes('확인') || text.includes('미입력')) {
      chipCls = 'toss-chip toss-chip-neutral';
    } else {
      chipCls = 'toss-chip toss-chip-warning';
    }
    verdictBadge.className = chipCls;
    verdictBadge.innerText = text || (v.isEligible ? '지원 요건 충족' : '요건 확인 필요');
  }

  if (bonusBadge) {
    if (v.hasBonus) {
      bonusBadge.className = 'toss-chip toss-chip-info';
      bonusBadge.innerText = '가산점 5% 확보';
    } else {
      bonusBadge.className = 'toss-chip toss-chip-neutral';
      bonusBadge.innerText = '가점 미보유 (선택)';
    }
  }

  if (roundBadge && v.roundAvailabilityText) {
    let rText = v.roundAvailabilityText.replace(/[🟢🟡🔴⚪🔵]\s*/g, '');
    let rCls = 'toss-chip toss-chip-neutral';
    if (rText.includes('마감')) {
      rCls = 'toss-chip toss-chip-neutral text-slate-600';
    } else if (rText.includes('예정')) {
      rCls = 'toss-chip toss-chip-info';
    } else {
      rCls = 'toss-chip toss-chip-neutral';
    }
    roundBadge.className = rCls;
    roundBadge.innerText = rText;
  }
}
window.evaluateSpecReadiness = evaluateSpecReadiness;


  window.currentSpecTrack = 'all';
  window.currentCivilSubTrack = 'nat_9';

  // [v10.9 NEW] 트랙/목표기관 변경 시 입력 체크리스트(.spec-item) 강조 상태 및 상단 배지 공통 동기화 헬퍼
  window.applySpecTrackItemHighlights = function(trackArg) {
    const track = trackArg || window.currentSpecTrack || 'all';
    const badgeMap = {
      all: '전체 공통 종합',
      construction: '🏗️ 건설 시공사 트랙',
      consulting: '📐 설계사 (엔지니어링) 트랙',
      public: '🏢 주요 SOC 공기업 트랙',
      civil_service: '🏛️ 국가직·지방직 공무원 트랙',
      safety: '🦺 안전관리·인프라 공학 트랙'
    };
    const badgeText = badgeMap[track] || '전체 공통 종합';
    const b1 = document.getElementById('track-active-badge');
    if (b1) b1.innerText = badgeText;
    const b2 = document.getElementById('track-name-badge');
    if (b2) b2.innerText = badgeText;

    const items = document.querySelectorAll('.spec-item');
    items.forEach(item => {
      const trackHighlight = item.getAttribute('data-track-highlight') || '';
      const targetList = trackHighlight.split(',').map(s => s.trim()).filter(Boolean);
      const isRelevant = (track === 'all') ? true : targetList.includes(track);

      if (isRelevant) {
        item.classList.remove('opacity-40', 'grayscale');
        if (track === 'all') {
          item.classList.remove('ring-2', 'ring-brand-500/20', 'bg-brand-50/20');
        } else {
          item.classList.add('ring-2', 'ring-brand-500/20', 'bg-brand-50/20');
        }
      } else {
        item.classList.add('opacity-40', 'grayscale');
        item.classList.remove('ring-2', 'ring-brand-500/20', 'bg-brand-50/20');
      }
    });
  };

  window.filterCivilSubTrack = function(sub) {
    const normalizeSubMap = {
      nat_9: 'nat_9',
      loc_9: 'loc_9',
      seoul_9: 'loc_9',
      nat_7: 'nat_7',
      molit_7: 'nat_7',
      loc_7: 'loc_7',
      seoul_7: 'loc_7'
    };
    const normalizedSub = normalizeSubMap[sub] || 'nat_9';
    window.currentCivilSubTrack = normalizedSub;
    window.currentSpecTrack = 'civil_service';
    document.querySelectorAll('.spec-track-btn').forEach(btn => {
      const active = btn.getAttribute('data-track') === 'civil_service';
      btn.className = active
        ? 'spec-track-btn active shrink-0 whitespace-nowrap px-3.5 py-2 rounded-xl text-xs font-extrabold transition-all bg-ink-900 text-white shadow-soft'
        : 'spec-track-btn shrink-0 whitespace-nowrap px-3.5 py-2 rounded-xl text-xs font-extrabold transition-all bg-white hover:bg-ink-50 text-ink-600 border border-ink-200';
    });
    const subNav = document.getElementById('civil-sub-nav');
    if (subNav) subNav.classList.remove('hidden');
    document.querySelectorAll('.civil-sub-btn').forEach(btn => {
      const active = btn.getAttribute('data-sub') === normalizedSub;
      btn.className = active
        ? 'civil-sub-btn active px-3 py-1 rounded-lg text-xs font-bold bg-amber-500 text-ink-950 shadow-sm'
        : 'civil-sub-btn px-3 py-1 rounded-lg text-xs font-bold bg-ink-800 text-slate-300 hover:bg-ink-700';
    });
    const subToCompMap = {
      nat_9: 'nat_9',
      loc_9: 'seoul_9',
      nat_7: 'molit_7',
      loc_7: 'loc_7'
    };
    const mappedComp = subToCompMap[normalizedSub] || 'nat_9';
    const sel = document.getElementById('target_company_selector');
    const prevComp = sel ? sel.value : null;
    if (sel && sel.value !== mappedComp) {
      sel.value = mappedComp;
    }
    if (prevComp && prevComp !== mappedComp) {
      const selCutoff = document.getElementById('sel_cutoff_verify');
      if (selCutoff) selCutoff.value = 'unverified';
      window._cutoffVerifiedTargetKey = null;
      window._cutoffVerifiedSpecSig = null;
      if (typeof safeStorage !== 'undefined' && safeStorage) {
        safeStorage.setItem('civil_nav_cutoff_verify', 'unverified');
        safeStorage.removeItem('civil_nav_cutoff_verify_target');
      }
    }
    if (!window._isAppResetting && typeof safeStorage !== 'undefined' && safeStorage) {
      safeStorage.setItem('civil_nav_spec_track', 'civil_service');
      safeStorage.setItem('civil_nav_civil_sub', normalizedSub);
      safeStorage.setItem('civil_nav_target_company', mappedComp);
    }
    if (typeof window.applySpecTrackItemHighlights === 'function') {
      window.applySpecTrackItemHighlights('civil_service');
    }
    if (typeof window.syncTargetCompanyMetaUI === 'function') {
      window.syncTargetCompanyMetaUI(mappedComp);
    }
    calculateScore();
  };

  const TARGET_COMPANY_DB = {
    korail: {
      name: '한국철도공사(코레일)',
      isOfficial: true,
      sourceType: '2027 상반기 채용방식 변경 사전예고 기준',
      sourceLabel: '[사전예고] 한국철도공사 (2026.09.15 예고 · 2027 상반기 공고 2월 계획 · 확인 2026.12.27)',
      orgName: '한국철도공사',
      noticeName: '2027년 상반기 채용방식 변경 사전예고',
      yearRound: false,
      series: '토목 일반 (공개경쟁)',
      officialNoticeUrl: 'https://info.korail.com/info/selectBbsNttView.do?key=733&bbsNo=198&nttNo=27302&searchCtgry=&searchCnd=all&searchKrwd=&integrDeptCode=&pageIndex=1',
      docBasis: '한국철도공사 2027년 상반기 채용방식 변경 사전예고(2026.09.15) 및 2026년 상반기 신입사원 채용 공고·참고자료 — 배점·일정은 2027년 공고에서 최종 확정',
      checkDate: '2026.12.27',
      isPastReference: false,
      announcement: '2027년 상반기 신입 공고 예정 (2월 계획) / 토목 일반 — 서류전형이 어학 40점 + 자격증 60점, 10배수 이내 선발로 변경',
      essential: '[지원 필수조건] 학력·어학·자격증 필수 조건 없음 (2026 상반기 공고: 학력무관 / 어학·자격증이 없어도 지원은 가능하지만 서류 점수가 0점에 가까워 10배수 안에 들기 어려움)',
      paper: '서류 10배수 이내 선발: 어학 40점(TOEIC 850점 이상 만점, 미만은 점수 ÷ 850 × 40) + 자격증 60점(원점수 20점 × 3) / 자기소개서는 필기 합격자만 제출',
      licenses: '자격증 원점수 20점 = 일반 자격증 최대 3개(12점) + 철도 직무 자격증 최대 2개(8점) / 기사 4점·산업기사 2.5점·기능사 1점 (2026 상반기 필기 가점 기준)',
      exam: '필기 70분 70문항: NCS 30 + 토목일반 30(측량학·토질역학·응용역학·토목시공학·철근콘크리트) + 철도법령 10 → 실기(레일 절손 시 응급조치, 약 10분) → 면접 (2026 상반기 기준)',
      unconfirmed: '2027년 상반기 공고가 아직 나오지 않았습니다. 접수일·토목 선발인원·자격 인정 기준일·세부 배점은 공고 원문에서 확인하세요.',
      link: 'https://info.korail.com/info/selectBbsNttView.do?key=733&bbsNo=198&nttNo=27302&searchCtgry=&searchCnd=all&searchKrwd=&integrDeptCode=&pageIndex=1',
      date: '2027 상반기 사전예고 기준 (확인 2026.12.27)',
      salaryDetails: {
        baseSalary: '이 사이트에서는 아직 확인하지 않았습니다 — 알리오(ALIO) 신입사원 초임 공시에서 확인하세요',
        allowances: '채용 공고와 알리오 공시에서 확인',
        dormSupport: '채용 공고에서 확인',
        source: '[확인 필요]',
        note: '확인되지 않은 금액은 적지 않았습니다.'
      }
    },
    ex_corp: {
      name: '한국도로공사',
      isOfficial: true,
      sourceType: '공식 공고 원문 · 2026년 하반기(2026.09.22 마감) 참고',
      sourceLabel: '[공식 공고 · 접수마감] 한국도로공사 (접수마감 2026.09.22 / 최종발표 2026.11.27 · 확인 2026.11.05)',
      orgName: '한국도로공사',
      noticeName: '2026년 하반기 신입사원(5급 대졸수준) 채용공고',
      yearRound: false,
      series: '토목(일반/교통)',
      officialNoticeUrl: 'https://www.korea.kr/archive/recruitInfoView.do?dataId=394067',
      docBasis: '한국도로공사 2026년 하반기 신입사원(5급 대졸수준) 채용공고 및 붙임 (접수마감 2026.09.22 / 모집인원: 토목(일반) 16명, 토목(교통) 8명)',
      checkDate: '2026.11.05',
      isPastReference: true,
      announcement: '2026년 하반기 신입사원(5급 대졸수준) 채용 / 토목(일반 16명, 교통 8명) [접수마감 2026.09.22 기준]',
      essential: '[지원 필수조건] 토목기사 등 해당분야 기사 필수 (서류 접수 마감일 2026.09.22까지 최종 합격 발표분 한함), 일반전형 공인어학(TOEIC 700·TEPS 264·TOEIC Speaking IM2·영어 OPIc IM1 중 1개 이상) (서류 적부 · 적격자 전원 필기 응시)',
      paper: '서류전형 적격/부적격 판정 (지원 필수 어학·기사 요건 충족 시 적격자 전원 필기시험 응시 / 모집: 토목(일반) 16명, 토목(교통) 8명)',
      licenses: '지원 필수: 토목분야 기사 이상(토목기사 등, 접수마감일 2026.09.22까지 취득) / 필기전형 부가가점: 공고문 별첨 부가가점 기준표 확인',
      exam: '직업기초능력평가(NCS) + 직무수행능력평가(토목 직무 전공필기) + 필기전형 부가가점(공고문 붙임 기준)',
      unconfirmed: '2026년 하반기 공채는 2026.09.22 접수 마감 후 2026.11.27 최종 발표로 전형이 끝났으며, 2027년 차기 지원자는 원서접수 마감일까지 자격증 최종합격 및 인정 어학성적(TOEIC 700·TEPS 264·TOEIC Speaking IM2·영어 OPIc IM1)을 사전 확보해야 합니다.',
      link: 'https://www.korea.kr/archive/recruitInfoView.do?dataId=394067',
      date: '2026년 하반기 공식 공고 기준 (접수마감 2026.09.22 / 확인일 2026.11.05)',
      salaryDetails: {
        baseSalary: '[ALIO 공시 대졸사무직 표준] 4,236.9만 원(2025 결산) → 4,385만 원(2026 예산) / [토목 채용공고 처우] 5급 대졸 신입 기본급 및 고정수당 적용 (비교표 공시 표준 행 참조)',
        allowances: '경영평가 성과급 별도 (2년차 이후 지급률 반영), 야간/휴일근무 수당 법정 지급',
        dormSupport: '[지원혜택] 본사(김천) 및 지방 지사 순환근무 시 사택 또는 합숙소 지원',
        source: '[근거: ALIO 경영공시 및 도로공사 공고] ALIO 신입사원 초임 공시 (2025 결산 4,236.9만 원 / 2026 예산 4,385만 원)',
        note: '공시 표준 초임은 대졸 일반사무직 기준이며, 토목 기술직은 현장·교대 수당 등에 따라 실 수령액 차이가 발생할 수 있습니다.'
      }
    },
    lh_corp: {
      name: 'LH 한국토지주택공사',
      isOfficial: true,
      sourceType: '공식 공고 원문 (인정기준일 2026.09.28까지 · 마감 2026.09.29 17시)',
      sourceLabel: '[공식 공고 · 접수마감] 한국토지주택공사 (접수마감 2026.09.29 17시 · 자격/어학 인정기준 2026.09.28까지 · 확인 2026.11.05)',
      orgName: '한국토지주택공사 (LH)',
      noticeName: '2026년 5급 신입직원 채용공고',
      yearRound: false,
      series: '도시조성·토목(전국 22명, 수도권 22명)',
      officialNoticeUrl: 'https://www.lh.or.kr/boardDownload.es?bid=0053&list_no=734050&seq=1',
      docBasis: '한국토지주택공사 2026년 신입직원(5급) 채용공고문 (list_no=734050, 12·14·18·19쪽 / 마감 2026.09.29 17시, 인정기준일 2026.09.28까지)',
      checkDate: '2026.11.05',
      isPastReference: true,
      announcement: '2026년 5급 신입직원 채용공고 (접수마감 2026.09.29 17:00 / 자격·어학 인정기준 2026.09.28까지) / 토목(전국 22명, 수도권 22명)',
      essential: '[지원 필수조건] 직무 관련 기사 9종(토목·건설안전·콘크리트·건설재료시험·측량및지형공간정보·철도토목·해양공학·지적·응용지질기사) 또는 관련 기술사 중 1개 이상 보유 (인정기준일 2026.09.28까지 최종 합격 발표분 한함, 28일 당일 포함) / [서류 평가항목] 공인어학(TOEIC 환산점수 ÷ 990 × 70점 배점, 565점 미만도 기본점수 28점 부여되어 지원 가능, 2026.09.28까지 발표분)',
      paper: '일반 기사(9종): 서류 30배수 정량 서열화 (어학 70점 + 자격증 30점 = 100점 만점 / 자소서 서류점수 미반영) / ※ 인정 기술사 보유 시: 서류전형 면제 및 필기·면접 가점 등 별도 우대 조건 적용(공고 원문 12·18·19쪽 확인)',
      licenses: '지원 필수 인정(12쪽): 토목·건설안전·콘크리트·건설재료시험·측량및지형공간정보·철도토목·해양공학·지적·응용지질기사(기사 9종) 및 관련 기술사(인정 기술사는 서류 면제·필기/면접 가점 등 12·18·19쪽 별도 우대 확인 / ※ 산업안전기사·산업기사는 토목 지원필수 단독 불인정) / 서류 평가·가점(14쪽): 한능검 2급 이상(만점 배점), 컴활 1·2급(IT 배점 인정)',
      exam: 'NCS 직업기초능력평가 + 직무 전공시험 6개 분야 (응용역학, 수리수문학, 토질역학, 철근콘크리트 및 강구조, 측량학, 상하수도공학)',
      unconfirmed: '2026년 하반기 공채는 2026.09.29 17:00 접수가 끝난 회차입니다(공고상 최종발표 12.17). 자격증 최종 합격 발표일 및 어학 성적 발표일이 인정기준일(2026.09.28까지, 28일 당일 포함) 기준이므로 차기 준비 시 마감 전일 기준에 유의하세요.',
      link: 'https://www.lh.or.kr/boardDownload.es?bid=0053&list_no=734050&seq=1',
      date: '2026년 하반기 공식 공고문 기준 (접수마감 2026.09.29 17시 / 인정기준일 2026.09.28까지 · 확인 2026.11.05)',
      salaryDetails: {
        baseSalary: '[ALIO 공시 대졸사무직 표준] 4,118.4만 원(2025 결산) → 4,218.4만 원(2026 예산) / [토목 채용공고 처우] 채용형 인턴(약 4개월) 약정보수 후 정규직(5급) 전환 (비교표 공시 표준 행 참조)',
        allowances: '정규직 전환 후 경영평가 성과급 별도, 당직 및 현장수당 지급',
        dormSupport: '[지원혜택] 진주 본사 및 지역본부 순환 시 미혼자 합숙소 또는 주거지원금 지원',
        source: '[근거: ALIO 경영공시 및 LH 공고] ALIO 신입사원 초임 공시 (2025 결산 4,118.4만 원 / 2026 예산 4,218.4만 원)',
        note: '채용형 인턴 기간(약 4개월)은 약정 보수가 적용되며 전환 평가 후 정규 임용됩니다. 공시 표준 초임은 대졸 일반사무직 기준입니다.'
      }
    },
    nat_9: {
      name: '국가공무원 9급 시설직렬(일반토목)',
      isOfficial: true,
      sourceType: '공식 공고 원문 및 2027년 일정 확정 발표',
      sourceLabel: '[공식 발표] 2027년 국가직 시험일정 및 개편안 확정 (필기 2027.03.27 · 확인 2026.11.05)',
      orgName: '인사혁신처 국가공무원 채용시스템',
      noticeName: '2027년도 국가공무원 9급 공개경쟁채용시험',
      yearRound: false,
      series: '시설직류(일반토목 9급)',
      officialNoticeUrl: 'https://www.mpm.go.kr/mpm/comm/newsPress/newsPressRelease/?boardId=bbs_0000000000000029&cntId=4360&mode=view',
      docBasis: '2027년도 국가공무원 공채 시험일정 발표(인사혁신처 2026.11.05) 및 9급 공채 시험과목 개편안',
      checkDate: '2026.11.05',
      isPastReference: false,
      announcement: '2027년도 국가직 9급 공채 확정 (원서접수 2027.01.25~01.29 · 필기 2027.03.27) / 시설직류(일반토목)',
      essential: '[지원 필수조건] 18세 이상 (학력·경력·자격 무관, 전국 거주지 제한 없음)',
      paper: '서류전형 없음 (원서접수자 전원 1차 지필시험 응시 / 가산점 자격 필기시험 전일까지 등록)',
      licenses: '[필기 가점] 법정 가산점: 토목기사 5%, 토목산업기사 5% (공무원임용시험령 기준 9급 시설직렬 과목별 5% 동일 부여)',
      exam: '1·2차 병합 필기 4과목 (국어, 영어, 응용역학개론, 토목설계 · 과목당 25문항 총 100문항, 110분) + 한국사 한능검(심화 3급 이상, 2027.03.26까지 발표분) 대체',
      unconfirmed: '[2027 확정 일정] 원서접수 2027.01.25~01.29, 필기시험 2027.03.27, 최종 합격 2027.06.16. 한국사는 한능검 심화 3급 이상(2027.03.26까지 발표 성적)으로 대체. 나머지 4과목 각 25문항, 총 100문항·110분 개편. (한능검 제82회 2027.02.13, 정기접수 1.12~1.19)',
      link: 'https://www.mpm.go.kr/mpm/comm/newsPress/newsPressRelease/?boardId=bbs_0000000000000029&cntId=4360&mode=view',
      date: '2027년 국가직 시험일정 발표 기준 (2026.11.05 발표 · 확인: mpm.go.kr)',
      salaryDetails: {
        baseSalary: '[대상: 9급 1호봉 신입 / 현금보수] 기본급 월 2,133,000원 (12개월 25,596,000원) / [수당 포함 총보수] 인사혁신처 발표 9급 신입 표준 연 3,428만 원 수준',
        allowances: '정액급식비(월 16만 원), 직급보조비(17.5만), 명절휴가비·시간외근무수당 등 합산 실수령 약 220만~245만 원/월',
        dormSupport: '[지원혜택] 부처 배정 지역에 따라 공무원 임대주택 또는 독신자 숙소 신청 가능',
        source: '[근거: 공식 법령 및 보도자료] 인사혁신처 2026년도 공무원보수규정 및 청년공무원 보수 보도자료',
        note: '2026년 금액입니다. 2027년 봉급표는 12월 29일 국무회의 의결 뒤 확정될 예정입니다(총보수 3.9% 인상안). 기본급 외 정근수당, 명절휴가비, 성과상여금(연 1회) 등이 지급되며 2026년 기준 연 보수 3,428만 원 수준입니다.'
      }
    },
    seoul_9: {
      name: '서울특별시·지방직 9급 (일반토목)',
      isOfficial: true,
      sourceType: '공식 공고 원문 및 2027년 개편안',
      sourceLabel: '[공식 공고] 서울특별시·지방자치단체 (확인 2026.11.05)',
      orgName: '서울특별시 인재개발원 / 자치단체 원서접수센터',
      noticeName: '2027년도 서울특별시·지방공무원 제2회 공개경쟁임용시험',
      yearRound: false,
      series: '시설직렬(일반토목)',
      officialNoticeUrl: 'https://gosi.seoul.go.kr',
      docBasis: '행정안전부 지방직 9급 공채 개편 확정안 및 지자체 임용시험 계획',
      checkDate: '2026.11.05',
      isPastReference: false,
      announcement: '2027년도 서울특별시·지방공무원 9급 임용시험 (원서접수 2027.03.22~03.26 · 필기 2027.06.19 · 4과목 100문항·110분 + 한능검 대체) / 일반토목 9급',
      essential: '[지원 필수조건] 18세 이상 (서울시는 거주지 제한 없음 / 타 지자체는 당해 1.1. 이전 주소지 또는 합산 3년 거주 요건 확인)',
      paper: '서류전형 없음 (원서접수자 전원 지필시험장 응시 / 필기시험 전일까지 자격증 유효 등록)',
      licenses: '[필기 가점] 법정 가산점: 토목기사 5%, 토목산업기사 5% (지방공무원 임용시험령 기준 9급 시설직렬 과목별 5% 동일 부여)',
      exam: '1·2차 병합 필기 4과목 (국어, 영어, 응용역학개론, 토목설계 · 과목당 25문항 총 100문항, 110분) + 한국사 한능검(심화 3급 이상) 대체',
      unconfirmed: '[2027 지방직 9급 개편 확정] 2027년부터 지방직 9급도 필기 4과목(각 25문항, 총 100문항 110분)으로 개편되고 한국사는 한능검 3급 이상으로 대체 확정. 2027년 일정: 원서접수 3.22~3.26, 필기 6.19(전국 동시, 1개 지자체만 접수). 거주지 요건은 지자체 공고 확인 필수.',
      link: 'https://gosi.seoul.go.kr',
      date: '2027년 개편 확정안 기준 (확인 2026.11.05)',
      salaryDetails: {
        baseSalary: '[대상: 9급 1호봉 신입 / 현금보수] 기본급 월 2,133,000원 (12개월 25,596,000원) / [수당 포함 총보수] 인사혁신처 발표 9급 신입 표준 연 3,428만 원 수준',
        allowances: '정액급식비(월 16만 원), 직급보조비(17.5만), 정액수당, 명절휴가비·시간외근무수당 등 합산 시 실수령 약 220만~245만 원/월',
        dormSupport: '[지원혜택] 지자체 관사 지원은 원칙적으로 제한적 (연고지 지자체 정주 근무 기본)',
        source: '[근거: 공식 법령 및 보도자료] 인사혁신처 2026년도 공무원보수규정 및 청년공무원 보수 보도자료',
        note: '기본급 외 직무수당, 정근수당가산금, 성과상여금(연 1회) 등이 지급됩니다.'
      }
    },
    molit_7: {
      name: '국가공무원 7급 시설직렬(일반토목)',
      isOfficial: true,
      sourceType: '공식 발표 일정 (인사혁신처 2026.11.05)',
      sourceLabel: '[공식 발표] 2027년 국가직 7급 일정 확정 (PSAT 2027.07.10 / 원서접수 07.12~07.16 · 확인 2026.11.05)',
      orgName: '인사혁신처 국가공무원 채용시스템',
      noticeName: '2027년도 국가공무원 7급 공개경쟁채용시험',
      yearRound: false,
      series: '시설직류(일반토목 7급)',
      officialNoticeUrl: 'https://www.mpm.go.kr/mpm/comm/newsPress/newsPressRelease/?boardId=bbs_0000000000000029&cntId=4360&mode=view',
      docBasis: '2027년도 국가공무원 공채 시험일정 발표(인사혁신처 2026.11.05) 및 7급 PSAT 시행계획',
      checkDate: '2026.11.05',
      isPastReference: false,
      announcement: '2027년도 국가직 7급 공채: PSAT 2027.07.10 시행, 원서접수 2027.07.12~07.16 / 시설직류(일반토목)',
      essential: '[지원 필수조건] 18세 이상 (학력·경력·거주지 제한 없음) / 영어(토익 700+) 및 한능검(심화 2급+) 인정 기준이 공채 원서접수 마감일인 2027.07.16까지 발표된 성적으로 변경',
      paper: '1차 PSAT(공직적격성평가: 언어논리, 상황판단, 자료해석) 선발 (2027.07.10 시행)',
      licenses: '지원 필수(검정대체): 토익 700점+, 한능검 심화 2급+ (2027.07.16까지 발표분) / [필기 가점] 2차 전문과목: 토목기사 등 5%, 산업기사 3% 법정 가산',
      exam: '1차 PSAT(2027.07.10) → 2차 전문 4과목 (물리학개론, 응용역학, 수리수문학, 토질역학 각 25문항, 100분) → 3차 면접시험',
      unconfirmed: '[2027 국가직 7급 확정] PSAT 기본 원서접수 2027.05.17~05.21 · 시험 2027.07.10, 공채 원서접수 2027.07.12~07.16. 영어 및 한국사능력검정 인정 기준이 접수 마감일(2027.07.16)까지 발표된 성적으로 변경. 일반토목 선발인원 등 세부사항은 2027년 1월 초 공고 예정.',
      link: 'https://www.mpm.go.kr/mpm/comm/newsPress/newsPressRelease/?boardId=bbs_0000000000000029&cntId=4360&mode=view',
      date: '2027년 국가직 시험일정 발표 기준 (2026.11.05 발표 · 확인: mpm.go.kr)',
      salaryDetails: {
        baseSalary: '[대상: 7급 1호봉 신입 / 현금보수] 기본급 월 2,317,100원 (12개월 기본급 합계 27,805,200원 · 인사혁신처 2026 공무원보수규정 [별표 3]) / 수당 포함 총보수 추정 세전 약 3,500만~3,900만 원',
        allowances: '정액급식비(월 16만 원), 직급보조비(18.5만), 명절휴가비·전문직무수당 등 합산 세전 약 250만~280만 원/월',
        dormSupport: '[지원혜택] 세종 정부청사 및 중앙부처 배정 시 공무원 임대주택 또는 세종시 이전기관 전세자금 연계',
        source: '[근거: 공식 법령 기반] 인사혁신처 2026년도 공무원보수규정 및 공무원수당 등에 관한 규정',
        note: '국토부 등 기술직 공무원은 현장 파견 또는 출장 시 별도 출장여비가 지급됩니다.'
      }
    },
    loc_7: {
      name: '지방공무원 7급 시설직렬(일반토목)',
      isOfficial: true,
      sourceType: '공식 공고 원문 및 2027 PSAT 국어 대체 개편',
      sourceLabel: '[공식 공고] 지방자치단체 인터넷원서접수센터 (확인 2026.11.05)',
      orgName: '각 시·도 인사위원회 (서울시·경기도 등 지방자치단체)',
      noticeName: '2027년도 지방공무원 7급 공개경쟁임용시험',
      yearRound: false,
      series: '시설직렬(일반토목 7급)',
      officialNoticeUrl: 'https://local.gosi.go.kr',
      docBasis: '행정안전부 지방직 7급 국어 PSAT 대체 개편 고시 및 시·도별 시행계획',
      checkDate: '2026.11.05',
      isPastReference: false,
      announcement: '2027년도 지방공무원 7급 공채: 국어 PSAT 기본 대체 도입 확정 / 시설직렬(일반토목)',
      essential: '[지원 필수조건] 18세 이상, 영어 능력검정(토익 700점 등) 및 한국사능력검정 2급 이상 사전등록 필수 (지자체별 거주지 요건 확인)',
      paper: '서류전형 없음 (1차 PSAT 대체 및 전공 필기 응시)',
      licenses: '지원 필수(검정대체): 토익 700점+, 한능검 2급+ / [필기 가점] 법정 가산점: 토목기사 등 관련 기사 5%, 산업기사 3% 가산',
      exam: '1차 국어 PSAT 기본 대체 + 2차 전문 4과목 (물리학개론, 응용역학, 수리수문학, 토질역학 각 25문항) 분리 시행 확정',
      unconfirmed: '[2027 지방직 7급 확정] 원서접수 2027.07.12~07.16, 필기 2027.10.16. 국어는 PSAT 기본(접수 5.17~5.21 · 시험 7.10)으로 대체. (행정안전부 지방직 개편 확정)',
      link: 'https://local.gosi.go.kr',
      date: '2027년 지방직 개편 확정 기준 (확인 2026.11.05)',
      salaryDetails: {
        baseSalary: '[대상: 7급 1호봉 신입 / 현금보수] 기본급 월 2,317,100원 (12개월 기본급 합계 27,805,200원 · 인사혁신처 2026 공무원보수규정 [별표 3]) / 수당 포함 총보수 추정 세전 약 3,500만~3,900만 원',
        allowances: '정액급식비(월 16만 원), 직급보조비(18.5만), 기술정보수당 등 합산 세전 약 250만~280만 원/월',
        dormSupport: '[지원혜택] 해당 시·도 관내 순환근무 기본 (도청 및 시·군·구청 배정)',
        source: '[근거: 공식 법령 기반] 지방공무원 보수규정 및 지방공무원 수당 등에 관한 규정',
        note: '2027년부터 국어 과목이 PSAT 기본으로 대체됩니다. 2027년 원서접수 7.12~7.16, 필기 10.16.'
      }
    },
    const_major: {
      name: '대형 종합건설사 (시평 상위권)',
      isOfficial: false,
      sourceType: '업계 경향 참고치',
      sourceLabel: '[업계 경향 참고치] 대형 시공사 준비 예시 (확인 2026.11.03)',
      orgName: '주요 대형 건설사 (현대·대우·DL·GS·포스코이앤씨 등)',
      noticeName: '2026년 상·하반기 신입사원 공개채용 (기업별 공고)',
      yearRound: false,
      series: '토목시공·토목기술',
      officialNoticeUrl: 'https://www.constructionworker.co.kr',
      docBasis: '주요 10대 건설사 최근 2개년 대졸 공채 공고문 종합 요약 (채용공고별 상이)',
      checkDate: '2026.11.03',
      isPastReference: true,
      announcement: '주요 대형 시공사 대졸 공채 / 대표 채용 준비 예시 (업계 경향 참고치)',
      essential: '[권장 준비] 토목 관련 전공 학사 이상, 공인어학 말하기(기업별 오픽 IM2 또는 토익스피킹 120 등 기준 상이)',
      paper: '서류심사 → 인적성검사 → 1·2차 직무/임원 면접 (현장실습 우대, 회사별 상이)',
      licenses: '권장 준비: 토목기사 / 직무 우대: 건설안전기사 (안전관리 역량 중시 경향)',
      exam: '회사별 인적성검사 (수리·추리·공간지각) 및 현장 직무 적합도 면접',
      unconfirmed: '현장 배치 시 숙식 제공 범위 및 국내·해외 전국 발령 조건 (기업별 공고 확인 필수)',
      link: 'https://www.constructionworker.co.kr',
      date: '대표 채용 준비 예시 (기업·연도별 공고 확인 필수 · 2026.11.03 정리)',
      salaryDetails: {
        baseSalary: '[대상: 2025~2026 10대 건설사 대졸 신입 / 현금보수] 계약 기본급 4,800만~5,300만 원 (본사 내근 세전 5,000만~5,600만 원 선 / 현장 배치 시 현장수당 합산 세전 총보상 5,600만~6,400만 원 내외, 경영성과급 별도 · 비교표 동일 기준)',
        allowances: '국내 현장 배치 시 변동 현장수당(월 50만~100만 원 · OT/휴일근무 포함 여부에 따라 상이), 귀향여비 별도',
        dormSupport: '[지원혜택] 국내 현장 발령 시 현장 인근 숙소(공동 사택·원룸) 및 현장 식당 식사(삼식) 지원 (본사 근무 시 미제공 일반적)',
        source: '[근거: DART 사업보고서·채용공고·업계 취합 기반 작성자 추정] 기업별 연봉계약서 상이',
        note: '비교표와 동일하게 계약 기본급(4,800만~5,300만 원)과 현장 배치 시 변동 현장수당(월 50만~100만 원)을 구분해 표시합니다.'
      }
    },
    design_major: {
      name: '메이저 종합설계사',
      isOfficial: false,
      sourceType: '업계 경향 참고치',
      sourceLabel: '[업계 경향 참고치] 종합설계사 준비 예시 (확인 2026.11.03)',
      orgName: '도화·유신·한국종합기술·건화 등 메이저 엔지니어링',
      noticeName: '2026년도 신입 엔지니어 공채 및 수시채용',
      yearRound: false,
      series: '도로·공항 / 구조 / 지반 / 수자원 / 철도부',
      officialNoticeUrl: 'https://www.koccon.or.kr',
      docBasis: '한국엔지니어링협회 공시 및 주요 설계사 공채 요강 종합 (채용공고별 상이)',
      checkDate: '2026.11.03',
      isPastReference: true,
      announcement: '주요 종합설계사 대졸 공채 / 대표 채용 준비 예시 (업계 경향 참고치)',
      essential: '[권장 준비] 토목공학 학사 이상, 토목기사 (구조/지반부는 석사 우대 경향, 회사·부서별 상이)',
      paper: '서류심사 (학부 전공 학점 및 설계 과제 포트폴리오 PDF 검토, 회사별 기준 상이)',
      licenses: '권장 준비: 토목기사 / 직무 우대: MIDAS Civil, AutoCAD, Civil 3D 활용 역량',
      exam: '전공 필기/약술 면접 (단순보/라멘 부재력도 작도 및 설계기준 기초)',
      unconfirmed: '부서별 석사 우대/필수 여부 및 도면 작도 실기 테스트 실시 유무 (기업별 공고 확인 필수)',
      link: 'https://www.koccon.or.kr',
      date: '대표 채용 준비 예시 (기업·연도별 공고 확인 필수 · 2026.11.03 정리)',
      salaryDetails: {
        baseSalary: '[대상: 2025~2026 상위 엔지니어링사 학사 신입 / 현금보수] 계약 기본급·고정수당 합산 세전 약 4,200만~4,700만 원 선 (프로젝트 성과급·OT 별도 · 비교표 동일 기준)',
        allowances: '설계 성과 인센티브(수주·실적 연동), 자격수당(토목기사 등), 시간외근무수당 별도',
        dormSupport: '[지원혜택] 본사·지사 사무실 내근 중심 (중식대 지원 일반적, 숙소 지원은 원거리 배치 등 제한적)',
        source: '[근거: 한국엔지니어링협회 임금실태조사·DART·채용포털 취합 · 작성자 추정]',
        note: '구조·지반 등 석사 학위 보유 신입의 경우 경력 호봉 인정 또는 별도 기본급 테이블이 적용될 수 있습니다.'
      }
    },
    safety_major: {
      name: '건설안전·시설물진단 전문직',
      isOfficial: false,
      sourceType: '법정 선임·진단기관 등록기준 분리',
      sourceLabel: '[법정 기준 분리] 안전관리자 선임(별표 4) vs 진단기관 등록기준(별표 11) (확인 2026.11.03)',
      orgName: '시공사 안전환경팀 / 국토안전관리원·안전진단 전문기관',
      noticeName: '2026년 건설안전관리자 선임 및 안전진단전문기관 등록기준(기술인력) 분리 안내',
      yearRound: true,
      series: '건설안전관리자 선임 / 시설물 안전진단전문기관 기술인력',
      officialNoticeUrl: 'https://www.law.go.kr/LSW/lsInfoP.do?ancYnChk=0&lsId=003786',
      docBasis: '산업안전보건법 시행령 [별표 4] 안전관리자 자격 기준 및 시설물의 안전 및 유지관리에 관한 특별법 시행령 [별표 11] 안전진단전문기관 등록기준(기술인력 기준)',
      checkDate: '2026.11.03',
      isPastReference: true,
      announcement: '건설안전관리자 법정 선임(산안법 시행령 별표 4) 및 시설물 안전진단전문기관 등록기준 기술인력(시설물안전법 시행령 별표 11) 분리 기준',
      essential: '[안전관리자 선임] 건설안전기사·산업안전기사 대표 인정(안전 관련 학위·산업기사+실무경력 등 타 법정 인정 경로 존재 / 자격증 미선택 시 입력 정보로는 확인되지 않음) / [시설물 진단기관 기술인력] 토목기사 단독으로 자동 충족되지 않으며 시설물안전법 시행령 [별표 11] 등록 분야(교량및터널·수리·항만 등)·건설기술인 기술등급(초·중·고급 등)·법정 정밀안전진단 교육 이수 등 추가 법정 조건 확인 필수',
      paper: '서류심사(안전관리자 선임 자격·인정경로 또는 진단기관 등록분야·기술등급·교육이수 요건 구분 확인) → 인적성검사 → 안전법령·위험성평가/시설물진단 실무면접 → 임원면접',
      licenses: '안전관리자 선임: 건설안전기사, 산업안전기사 (또는 산안법 시행령 별표 4의 안전 관련 학위 등 타 인정 경로) / 시설물 진단기관 기술인력(별표 11): 토목기사 + 해당 분야 건설기술인 기술등급·법정 교육 등 추가 요건 확인 (쌍기사 보유 시 대형 시공사·공공기관 우대)',
      exam: '산업안전보건법·중대재해처벌법(안전관리자) / 시설물안전법·정밀안전진단 지침 및 비파괴검사 기초(진단기관)',
      unconfirmed: '안전관리자 선임 기준(산안법 시행령 별표 4)과 안전진단전문기관 등록기준 기술인력 요건(시설물안전법 시행령 별표 11: 등록 분야·기술등급·법정 교육)은 별개의 법령 체계이므로 채용 직무별 공고문을 반드시 구분 확인하세요.',
      link: 'https://www.law.go.kr/LSW/lsInfoP.do?ancYnChk=0&lsId=003786',
      date: '산안법 시행령 별표 4 및 시설물안전법 시행령 별표 11 기준 (2026.11.03 확인)',
      salaryDetails: {
        baseSalary: '[대상: 2025~2026 신입 / 현금보수] 세전 약 4,200만~5,400만 원 선 (안전진단 전문기관 초임 4,000만~4,500만 원 내외 vs 대형 시공사 안전팀 계약직·정규직 4,600만~5,400만 원 내외로 고용형태·기관별 상이)',
        allowances: '법정 안전관리자 선임수당, 현장 배치 시 현장수당, 정밀안전진단 현장 출장여비 별도',
        dormSupport: '[지원혜택] 시공사 현장 안전팀 배치 시 현장 숙소 및 식사 제공 (진단기관은 본사 출퇴근+현장 출장 여비 지급 중심)',
        source: '[근거: 채용포털 공고 및 엔지니어링·안전진단 업계 임금 취합 · 작성자 추정] (※ 자격 기준만 법령 근거이며 보수는 기관별 상이)',
        note: '법령(산안법 별표 4·시설물안전법 별표 11)은 자격·선임·등록 기준만 규정하며 보수를 정하지 않습니다. 입사 지원 시 고용형태(정규직/프로젝트 계약직)와 수당 포함 범위를 반드시 확인하세요.'
      }
    }
  };

  if (typeof window !== 'undefined') {
    window.TARGET_COMPANY_DB = typeof TARGET_COMPANY_DB !== 'undefined' ? TARGET_COMPANY_DB : window.TARGET_COMPANY_DB;
  }
  window.syncTargetCompanyMetaUI = function(compKeyArg) {
    if (typeof window.syncRecruitRulesToView === 'function') {
      window.syncRecruitRulesToView();
    }
    const sel = document.getElementById('target_company_selector');
    const compKey = compKeyArg || (sel ? sel.value : 'ex_corp');
    const db = (typeof TARGET_COMPANY_DB !== 'undefined' ? TARGET_COMPANY_DB : (typeof window !== 'undefined' && window.TARGET_COMPANY_DB ? window.TARGET_COMPANY_DB : {}));
    const comp = db[compKey] || db.ex_corp || {};

    const elAnn = document.getElementById('meta-announcement');
    const elEss = document.getElementById('meta-essential');
    const elPap = document.getElementById('meta-paper');
    const elExm = document.getElementById('meta-exam');
    const elUnc = document.getElementById('meta-unconfirmed');
    const elLnk = document.getElementById('meta-link');
    const elDat = document.getElementById('company-check-date');
    const elRefBadge = document.getElementById('company-ref-badge');
    const elSalBox = document.getElementById('meta-salary-box');

    if (elAnn && comp.announcement) elAnn.innerText = comp.announcement;
    if (elEss && comp.essential) elEss.innerText = comp.essential;
    if (elPap && comp.paper) elPap.innerText = comp.paper;
    if (elExm && comp.exam) elExm.innerText = comp.exam;
    if (elUnc && comp.unconfirmed) elUnc.innerText = comp.unconfirmed;
    if (elLnk && comp.link) elLnk.href = comp.link;
    const elDocBasis = document.getElementById('detail-doc-basis');
    if (elDocBasis) elDocBasis.innerText = comp.docBasis || comp.announcement || '공식 공고 원문 연계 대조';
    if (elDat && comp.date) elDat.innerText = '기준 확인: ' + comp.date;

    if (elRefBadge) {
      if (comp.isOfficial === false || comp.isPastReference) {
        elRefBadge.className = 'text-xs font-bold px-2.5 py-0.5 rounded-full bg-amber-500/20 text-amber-300 border border-amber-500/30';
        elRefBadge.innerText = comp.sourceType || '업계 경향 참고치 (기업별 상이)';
      } else {
        elRefBadge.className = 'text-xs font-bold px-2.5 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 border border-emerald-500/30';
        elRefBadge.innerText = comp.sourceType || '공식 공고 원문 기준';
      }
    }
    if (elDat && comp.sourceLabel) {
      elDat.innerText = comp.sourceLabel;
    }

    const roundBadgeEl = document.getElementById('round-availability-badge');
    if (roundBadgeEl) {
      const rules = (typeof RECRUIT_RULES !== 'undefined') ? RECRUIT_RULES : (window.RECRUIT_RULES || {});
      const r = rules[compKey];
      if (r && r.applicationStatusBadge) {
        let badgeCls = 'bg-slate-700 text-slate-200 border border-slate-600';
        if (r.applicationStatus === 'closed') badgeCls = 'bg-rose-500/20 text-rose-300 border border-rose-500/40';
        else if (r.applicationStatus === 'closed_in_progress') badgeCls = 'bg-amber-500/20 text-amber-300 border border-amber-500/40';
        else if (r.applicationStatus === 'upcoming_2027') badgeCls = 'bg-blue-500/20 text-blue-300 border border-blue-500/40';
        roundBadgeEl.className = `px-2.5 py-1 rounded-lg text-xs sm:text-sm font-black ${badgeCls}`;
        roundBadgeEl.innerText = r.applicationStatusBadge;
      }
    }

    if (elSalBox && comp.salaryDetails) {
      // [v13.6] 어두운 상자 + '밝은 바탕용 진한 회색' 강제 규칙이 겹쳐 글자가 안 보이던 문제 → 밝은 상자
      elSalBox.innerHTML = '<div class="p-3.5 rounded-xl bg-slate-50 border border-slate-200 text-[13px] leading-relaxed text-ink-800 space-y-1.5">' +
        '<div class="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-1"><strong class="text-ink-900">💰 ' + comp.name + ' 보수 및 처우 요약</strong><span class="text-[11.5px] text-brand-700 sm:text-right">' + comp.salaryDetails.source + '</span></div>' +
        '<div><span class="font-bold text-ink-600">초임/기본급:</span> <span class="text-emerald-800 font-semibold">' + comp.salaryDetails.baseSalary + '</span></div>' +
        '<div><span class="font-bold text-ink-600">수당/상여:</span> ' + comp.salaryDetails.allowances + '</div>' +
        '<div><span class="font-bold text-ink-600">주거/복지:</span> ' + comp.salaryDetails.dormSupport + '</div>' +
        '<div class="text-[12px] text-ink-600 pt-1.5 border-t border-slate-200">※ ' + comp.salaryDetails.note + '</div>' +
        '</div>';
    }

  };

  window.onTargetCompanyChange = function() {
    const sel = document.getElementById('target_company_selector');
    const compKey = sel ? sel.value : 'ex_corp';
    if (!window._isAppBooting) {
      const selCutoff = document.getElementById('sel_cutoff_verify');
      if (selCutoff && window._cutoffVerifiedTargetKey && window._cutoffVerifiedTargetKey !== compKey) {
        selCutoff.value = 'unverified';
        window._cutoffVerifiedTargetKey = null;
        window._cutoffVerifiedSpecSig = null;
        if (typeof safeStorage !== 'undefined' && safeStorage) {
          safeStorage.setItem('civil_nav_cutoff_verify', 'unverified');
          safeStorage.removeItem('civil_nav_cutoff_verify_target');
        }
      } else if (selCutoff && !window._cutoffVerifiedTargetKey && selCutoff.value === 'verified') {
        selCutoff.value = 'unverified';
        if (typeof safeStorage !== 'undefined' && safeStorage) {
          safeStorage.setItem('civil_nav_cutoff_verify', 'unverified');
          safeStorage.removeItem('civil_nav_cutoff_verify_target');
        }
      }
    }
    if (!window._isAppBooting && typeof safeStorage !== 'undefined' && safeStorage) {
      safeStorage.setItem('civil_nav_target_company', compKey);
    }

    // [v10.0] 목표 기관 드롭다운 변경 시 진로 트랙 탭 & 공무원 세부 전형 버튼도 양방향 동기화
    const compToTrackMap = {
      korail: { track: 'public' },
      ex_corp: { track: 'public' },
      lh_corp: { track: 'public' },
      nat_9: { track: 'civil_service', sub: 'nat_9' },
      seoul_9: { track: 'civil_service', sub: 'loc_9' },
      molit_7: { track: 'civil_service', sub: 'nat_7' },
      loc_7: { track: 'civil_service', sub: 'loc_7' },
      const_major: { track: 'construction' },
      design_major: { track: 'consulting' },
      safety_major: { track: 'safety' }
    };
    const mapping = compToTrackMap[compKey];
    if (mapping) {
      window.currentSpecTrack = mapping.track;
      if (!window._isAppBooting && typeof safeStorage !== 'undefined' && safeStorage) {
        safeStorage.setItem('civil_nav_spec_track', mapping.track);
      }
      if (mapping.sub) {
        window.currentCivilSubTrack = mapping.sub;
        if (!window._isAppBooting && typeof safeStorage !== 'undefined' && safeStorage) {
          safeStorage.setItem('civil_nav_civil_sub', mapping.sub);
        }
        document.querySelectorAll('.civil-sub-btn').forEach(btn => {
          const active = btn.getAttribute('data-sub') === mapping.sub;
          btn.className = active
            ? 'civil-sub-btn active px-3 py-1 rounded-lg text-xs font-bold bg-amber-500 text-ink-950 shadow-sm'
            : 'civil-sub-btn px-3 py-1 rounded-lg text-xs font-bold bg-ink-800 text-slate-300 hover:bg-ink-700';
        });
      }
      document.querySelectorAll('.spec-track-btn').forEach(btn => {
        const active = btn.getAttribute('data-track') === mapping.track;
        btn.className = active 
          ? 'spec-track-btn active shrink-0 whitespace-nowrap px-3.5 py-2 rounded-xl text-xs font-extrabold transition-all bg-ink-900 text-white shadow-soft'
          : 'spec-track-btn shrink-0 whitespace-nowrap px-3.5 py-2 rounded-xl text-xs font-extrabold transition-all bg-white hover:bg-ink-50 text-ink-600 border border-ink-200';
      });
      const subNav = document.getElementById('civil-sub-nav');
      if (subNav) {
        if (mapping.track === 'civil_service') subNav.classList.remove('hidden');
        else subNav.classList.add('hidden');
      }
      if (typeof window.applySpecTrackItemHighlights === 'function') {
        window.applySpecTrackItemHighlights(mapping.track);
      }
    }

    window.syncTargetCompanyMetaUI(compKey);
    if (typeof window.calculateScore === 'function') {
      window.calculateScore();
    }
  };

  window.filterSpecTrack = function(track) {
    window.currentSpecTrack = track;
    if (!window._isAppBooting && typeof safeStorage !== 'undefined' && safeStorage) {
      safeStorage.setItem('civil_nav_spec_track', track);
    }
    document.querySelectorAll('.spec-track-btn').forEach(btn => {
      const active = btn.getAttribute('data-track') === track;
      btn.className = active 
        ? 'spec-track-btn active shrink-0 whitespace-nowrap px-3.5 py-2 rounded-xl text-xs font-extrabold transition-all bg-ink-900 text-white shadow-soft'
        : 'spec-track-btn shrink-0 whitespace-nowrap px-3.5 py-2 rounded-xl text-xs font-extrabold transition-all bg-white hover:bg-ink-50 text-ink-600 border border-ink-200';
    });

    const subNav = document.getElementById('civil-sub-nav');
    if (subNav) {
      if (track === 'civil_service') {
        subNav.classList.remove('hidden');
      } else {
        subNav.classList.add('hidden');
      }
    }

    // [v10.0 핵심 수정] 진로 트랙 탭 선택 시 목표 기관(target_company_selector)과 세부 전형을 일치시킴
    const sel = document.getElementById('target_company_selector');
    if (sel) {
      const curVal = sel.value;
      let nextComp = curVal;
      if (track === 'civil_service') {
        const subToComp = { nat_9: 'nat_9', loc_9: 'seoul_9', seoul_9: 'seoul_9', nat_7: 'molit_7', molit_7: 'molit_7', loc_7: 'loc_7', seoul_7: 'loc_7' };
        const compToSub = { nat_9: 'nat_9', seoul_9: 'loc_9', molit_7: 'nat_7', loc_7: 'loc_7', seoul_7: 'loc_7' };
        let curSub = window.currentCivilSubTrack;
        if ((!curSub || curSub === 'nat_9') && compToSub[curVal] && curVal !== 'nat_9') {
          curSub = compToSub[curVal];
          window.currentCivilSubTrack = curSub;
        }
        curSub = curSub || 'nat_9';
        nextComp = subToComp[curSub] || 'nat_9';
        if (!window._isAppBooting && !window._isAppResetting && typeof safeStorage !== 'undefined' && safeStorage) {
          safeStorage.setItem('civil_nav_civil_sub', curSub);
        }
        document.querySelectorAll('.civil-sub-btn').forEach(btn => {
          const active = btn.getAttribute('data-sub') === curSub;
          btn.className = active
            ? 'civil-sub-btn active px-3 py-1 rounded-lg text-xs font-bold bg-amber-500 text-ink-950 shadow-sm'
            : 'civil-sub-btn px-3 py-1 rounded-lg text-xs font-bold bg-ink-800 text-slate-300 hover:bg-ink-700';
        });
      } else if (track === 'public') {
        if (!['korail', 'ex_corp', 'lh_corp'].includes(curVal)) nextComp = 'korail';
      } else if (track === 'construction') {
        nextComp = 'const_major';
      } else if (track === 'consulting') {
        nextComp = 'design_major';
      } else if (track === 'safety') {
        nextComp = 'safety_major';
      }
      if (nextComp && sel.value !== nextComp) {
        sel.value = nextComp;
        if (!window._isAppBooting) {
          const selCutoff = document.getElementById('sel_cutoff_verify');
          if (selCutoff) selCutoff.value = 'unverified';
          window._cutoffVerifiedTargetKey = null;
          window._cutoffVerifiedSpecSig = null;
          if (typeof safeStorage !== 'undefined' && safeStorage) {
            safeStorage.setItem('civil_nav_cutoff_verify', 'unverified');
            safeStorage.removeItem('civil_nav_cutoff_verify_target');
          }
        }
        if (!window._isAppBooting && !window._isAppResetting && typeof safeStorage !== 'undefined' && safeStorage) {
          safeStorage.setItem('civil_nav_target_company', nextComp);
        }
      }
      if (typeof window.syncTargetCompanyMetaUI === 'function') {
        window.syncTargetCompanyMetaUI(sel.value);
      }
    }

    if (typeof window.applySpecTrackItemHighlights === 'function') {
      window.applySpecTrackItemHighlights(track);
    }

    calculateScore();
  };

  window.generateSeniorMicroPlan = function() {
    const stageEl = document.getElementById('sel_senior_stage');
    const hoursEl = document.getElementById('sel_senior_hours');
    const listEl = document.getElementById('senior_micro_actions_list');
    const badgeEl = document.getElementById('senior_plan_summary_badge');
    if (!stageEl || !hoursEl || !listEl) return;

    const stage = stageEl.value;
    const hours = hoursEl.value;

    const planDb = {
      undergrad_last: {
        low: [
          '학부 캡스톤 설계 결과물 1장 요약 포트폴리오 PDF 제작 (주 4시간)',
          '취약 역학 공식 암기 및 기사 필기 3개년 기출 요약집 복습 (주 3시간)',
          '희망 기업 2곳 공채 서류 접수일 캘린더 등록 및 필수 자격 요건 대조 (주 2시간)'
        ],
        mid: [
          '토목기사 실기 물량산출·공정표 취약 유형 10제 오답노트 완성 (주 8시간)',
          '공기업 NCS 또는 건설사 인적성 주 1회 실전 모의고사 풀이 및 리뷰 (주 6시간)',
          '캡스톤 프로젝트 구조해석/도면화 포트폴리오 정리 및 기술면접 구술 스크립트 작성 (주 6시간)'
        ],
        high: [
          '전공 필기 4대 역학 매일 30제 풀이 및 단권화 노트 보완 (주 14시간)',
          'NCS 모의고사 주 3회 풀이 및 오답 유형 심층 분석 (주 10시간)',
          '목표 기관별 자기소개서 직무수행계획서 초안 작성 및 선배 피드백 (주 8시간)'
        ]
      },
      grad_defer: {
        low: [
          '오픽 IM2+ 또는 토익 750+ 2주 단기 완성 모의고사 3회분 풀이 (주 4시간)',
          '취약 전공 1과목(응용역학/토질역학) 핵심 개념 20제 풀이 (주 3시간)',
          '취업 스터디 참여 및 서류 지원 캘린더 주간 점검 (주 2시간)'
        ],
        mid: [
          '공기업 전공 필기 봉투모의고사 주 2회 풀이 및 전과목 오답정리 (주 10시간)',
          '기사 자격 미보유 시 차기 1회차 실기 완성을 위한 공정·적산 집중 완성 (주 6시간)',
          'STAR 기법 기반 실무 경험(현장실습/캡스톤) 면접 1분 스피치 연습 (주 4시간)'
        ],
        high: [
          '주 5일 오전 전공역학 4시간 집중 풀이 (총 주 20시간)',
          '오후 NCS 모의고사 2시간 및 오답 복습 (총 주 10시간)',
          '저녁 스터디 참여 / 주 2회 모의 기술면접 진행 (총 주 5시간)'
        ]
      },
      dual_prep: {
        low: [
          '토목기사 필기 4대 역학 핵심 공식 암기 및 일일 20제 풀이 (주 5시간)',
          '토익 LC/RC 일일 1세트 집중 청취 및 단어 암기 (주 3시간)',
          '큐넷(Q-Net) 시험일정 및 원서접수 일정 알림 등록 (주 1시간)'
        ],
        mid: [
          '토목기사 필기 6과목 5개년 기출문제 풀이 및 취약과목 집중 보완 (주 12시간)',
          '토익 700점 목표 실전 RC 문법 포인트 및 LC 쉐도잉 (주 6시간)',
          '안전기사 또는 공무원 가산점 연계 학습 로드맵 점검 (주 2시간)'
        ],
        high: [
          '토목기사 필기 전과목 7개년 기출 2회독 및 오답노트 작성 (주 18시간)',
          '공인어학(토익 800+ 또는 오픽 IH) 단기 점수 확보 (주 8시간)',
          '취약 역학(응용역학 부정정, 토질 전단강도) 기본서 개념 재정립 (주 6시간)'
        ]
      },
      grad_school: {
        low: [
          '희망 지도교수 최근 3개년 연구논문 2편 정독 및 초록 정리 (주 4시간)',
          '학부 성적증명서 및 연구 관심분야 1장 에세이 초안 작성 (주 3시간)',
          '연구실 선배 또는 학부 연구생 면담 질문지 작성 (주 2시간)'
        ],
        mid: [
          '관심 연구실 사전 컨택 이메일 및 학술 포트폴리오 PDF 완성 (주 8시간)',
          '구조/지반 해석 프로그램(MIDAS Civil, ABAQUS) 기초 튜토리얼 실습 (주 6시간)',
          '학부 캡스톤 연구 데이터 분석 및 Python/MATLAB 코드 정리 (주 6시간)'
        ],
        high: [
          '학부 연구생 상근 참여 및 연구실 과제 실험/수치해석 보조 (주 18시간)',
          '대학원 입학 전형 구술면접(재료역학, 연속체역학 기초) 준비 (주 8시간)',
          '관련 분야 국내외 최신 저널 리뷰 및 연구계획서(SOP) 작성 (주 6시간)'
        ]
      }
    };

    const actions = (planDb[stage] && planDb[stage][hours]) || planDb.undergrad_last.mid;
    listEl.innerHTML = actions.map((act, idx) => 
      '<li class="flex items-start gap-2.5 p-2 rounded-xl hover:bg-ink-50 transition">' +
      '<span class="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-brand-100 text-brand-700 text-xs font-black">' + (idx + 1) + '</span>' +
      '<span class="text-ink-800 leading-snug">' + act + '</span>' +
      '</li>'
    ).join('');

    if (badgeEl) {
      const badgeTexts = { low: '병행 압축형', mid: '표준 집중형', high: '몰입 전업형' };
      badgeEl.innerText = badgeTexts[hours] || '맞춤 배분';
    }
  };

  function getLocalDateYMD(dArg) {
    const d = dArg || new Date();
    return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  }
  window.getLocalDateYMD = getLocalDateYMD;

  window.pushSeniorPlanToPlanner = function() {
    const listEl = document.getElementById('senior_micro_actions_list');
    if (!listEl) return;
    const items = listEl.querySelectorAll('li span.text-ink-800');
    if (!items.length) return;

    const stageEl = document.getElementById('sel_senior_stage');
    const stageLabel = (stageEl && stageEl.options && stageEl.selectedIndex >= 0) ? stageEl.options[stageEl.selectedIndex].text.split('(')[0].trim() : '선배 추천';

    let savedCustom = [];
    try {
      savedCustom = JSON.parse(safeStorage.getItem('civil_nav_planner_custom') || '[]');
      savedCustom = window.cnArr(savedCustom);
    } catch (e) {
      savedCustom = [];
    }

    let addedCount = 0;
    items.forEach(it => {
      const text = it.innerText.trim();
      if (text && !savedCustom.some(c => c.text === text)) {
        savedCustom.push({
          id: 'custom_' + Date.now() + '_' + Math.random().toString(36).substring(2, 7),
          text: text,
          done: false,
          star: true,
          tag: stageLabel,
          date: getLocalDateYMD()
        });
        addedCount++;
      }
    });

    safeStorage.setItem('civil_nav_planner_custom', JSON.stringify(savedCustom));
    if (typeof window.renderPlannerChecklist === 'function') {
      window.renderPlannerChecklist();
    }
    if (typeof window.renderActionPlanner === 'function') {
      window.renderActionPlanner();
    }

    if (addedCount === 0) {
      if (typeof showToast === 'function') {
        showToast('ℹ️ 선택하신 추천 과제들은 이미 내 계획표에 모두 등록되어 있습니다.', 'info');
      } else {
        alert('선택하신 추천 과제들은 이미 내 계획표에 모두 등록되어 있습니다.');
      }
    } else {
      if (typeof showToast === 'function') {
        showToast('✅ ' + addedCount + '개의 추천 과제가 [내 준비 계획]에 추가되었습니다!', 'success');
      } else {
        alert(addedCount + '개의 맞춤 마이크로 액션이 [준비 계획(액션 플래너)]에 등록되었습니다! 계획표로 이동합니다.');
      }
    }

    // Switch view/hash to paths and smooth scroll with temporary highlight pulse
    if (typeof window !== 'undefined') {
      if (typeof window.navigateToPlannerSection === 'function') {
        window.navigateToPlannerSection();
      } else {
        if (window.location && window.location.hash !== '#/careers/paths') {
          window.location.hash = '#/careers/paths';
        }
        setTimeout(() => {
          const plannerSec = document.getElementById('action-planner');
          if (plannerSec) {
            plannerSec.scrollIntoView({ behavior: 'smooth' });
          }
          const customCont = document.getElementById('plannerCustomContainer');
          if (customCont) {
            customCont.classList.add('ring-4', 'ring-brand-400', 'transition-all', 'duration-500');
            setTimeout(() => {
              customCont.classList.remove('ring-4', 'ring-brand-400');
            }, 2500);
          }
        }, 120);
      }
    }
  };
  window.resetChecklist = function() {
    window._isAppResetting = true;
    try {
      safeStorage.removeItem('civil_nav_specs');
      safeStorage.removeItem('civil_nav_history');
      safeStorage.removeItem('civil_nav_add_lic');
      safeStorage.removeItem('civil_nav_ce_state');
      safeStorage.removeItem('civil_nav_safety_type');
      safeStorage.removeItem('civil_nav_com');
      safeStorage.removeItem('civil_nav_cutoff_verify');
      safeStorage.removeItem('civil_nav_cutoff_verify_target');
      window._cutoffVerifiedTargetKey = null;
      window._cutoffVerifiedSpecSig = null;
      const checkboxes = document.querySelectorAll('.spec-chk');
      if (checkboxes && checkboxes.forEach) checkboxes.forEach(c => c.checked = false);
      const selAdd = document.getElementById('sel_add_license') || document.getElementById('sel_add_lic');
      if (selAdd) selAdd.value = 'none';
      const selHist = document.getElementById('sel_history') || document.getElementById('sel_hist_grade');
      if (selHist) selHist.value = 'none';
      const selCe = document.getElementById('sel_civil_eng_state');
      if (selCe) selCe.value = 'none';
      const selSafe = document.getElementById('sel_safety_type');
      if (selSafe) selSafe.value = 'none';
      const selCom = document.getElementById('sel_com');
      if (selCom) selCom.value = 'none';
      const selCutoff = document.getElementById('sel_cutoff_verify');
      if (selCutoff) selCutoff.value = 'unverified';
      calculateScore();
      if (typeof window.updateStorageStatusIndicator === 'function') {
        window.updateStorageStatusIndicator();
      }
    } finally {
      window._isAppResetting = false;
    }
  };

  function loadSavedChecklist() {
    window._isAppBooting = true;
    try {
      // 1. Restore target company, civil sub-track & spec track FIRST (in full sync)
      const savedCompany = safeStorage.getItem('civil_nav_target_company');
      const savedCivilSub = safeStorage.getItem('civil_nav_civil_sub');
      const savedTrack = safeStorage.getItem('civil_nav_spec_track');

      const normalizeSubMap = {
        nat_9: 'nat_9',
        loc_9: 'loc_9',
        seoul_9: 'loc_9',
        nat_7: 'nat_7',
        molit_7: 'nat_7',
        loc_7: 'loc_7',
        seoul_7: 'loc_7'
      };
      const compToSubMap = {
        nat_9: 'nat_9',
        seoul_9: 'loc_9',
        molit_7: 'nat_7',
        loc_7: 'loc_7',
        seoul_7: 'loc_7'
      };
      const subToCompMap = {
        nat_9: 'nat_9',
        loc_9: 'seoul_9',
        nat_7: 'molit_7',
        loc_7: 'loc_7'
      };
      const compToTrackMap = {
        korail: 'public',
        ex_corp: 'public',
        lh_corp: 'public',
        nat_9: 'civil_service',
        seoul_9: 'civil_service',
        molit_7: 'civil_service',
        loc_7: 'civil_service',
        const_major: 'construction',
        design_major: 'consulting',
        safety_major: 'safety'
      };

      const subFromSaved = savedCivilSub ? (normalizeSubMap[savedCivilSub] || null) : null;
      const subFromComp = savedCompany ? (compToSubMap[savedCompany] || null) : null;

      let resolvedSub = null;
      if (subFromSaved && subFromComp) {
        if (subFromSaved === subFromComp) {
          resolvedSub = subFromSaved;
        } else if (subFromSaved !== 'nat_9') {
          resolvedSub = subFromSaved;
        } else if (subFromComp !== 'nat_9') {
          resolvedSub = subFromComp;
        } else {
          resolvedSub = 'nat_9';
        }
      } else {
        resolvedSub = subFromSaved || subFromComp;
      }

      if (resolvedSub) {
        window.currentCivilSubTrack = resolvedSub;
      }

      let resolvedComp = savedCompany;
      const isCivilContext = (savedTrack === 'civil_service') || (!savedTrack && (resolvedSub || subFromComp));
      if (isCivilContext && resolvedSub) {
        resolvedComp = subToCompMap[resolvedSub] || resolvedComp;
      }

      const selComp = document.getElementById('target_company_selector');
      if (resolvedComp) {
        const db = (typeof TARGET_COMPANY_DB !== 'undefined' ? TARGET_COMPANY_DB : (typeof window !== 'undefined' && window.TARGET_COMPANY_DB ? window.TARGET_COMPANY_DB : {}));
        if (selComp && db && db[resolvedComp]) {
          selComp.value = resolvedComp;
        }
        if (compToSubMap[resolvedComp]) {
          window.currentCivilSubTrack = compToSubMap[resolvedComp];
        }
      }

      const effectiveTrack = savedTrack || (resolvedComp && compToTrackMap[resolvedComp]) || (resolvedSub ? 'civil_service' : null);
      if (effectiveTrack && typeof filterSpecTrack === 'function') {
        filterSpecTrack(effectiveTrack);
      }

      if (resolvedSub) {
        safeStorage.setItem('civil_nav_civil_sub', window.currentCivilSubTrack);
      }
      if (selComp && selComp.value && (savedCompany || resolvedComp)) {
        safeStorage.setItem('civil_nav_target_company', selComp.value);
      }

      // 2. Restore spec checkboxes & selects
      const saved = safeStorage.getItem('civil_nav_specs');
      const savedCom = safeStorage.getItem('civil_nav_com');

      if (saved) {
        try {
          const ids = JSON.parse(saved);
          const legacyMap = {
            'chk_civil_pe': 'chk_civil_eng',
            'chk_lang': 'chk_speaking'
          };

          ids.forEach(id => {
            const mappedId = legacyMap[id] || id;
            const el = document.getElementById(mappedId);
            if (id === 'chk_com') {
              // [v10.0 수정] 이전 버전 '컴활 1급 또는 사무자동화산업기사' 기록을 임의로 2급으로 바꾸지 않고 재선택 안내 상태로 전환
              const selCom = document.getElementById('sel_com');
              if (selCom && (!savedCom || savedCom === 'none')) {
                const optComLegacy = document.getElementById('opt_com_legacy_reselect');
                if (optComLegacy) optComLegacy.hidden = false;
                selCom.value = 'need_reselect';
                safeStorage.setItem('civil_nav_com', 'need_reselect');
              }
            } else if (id === 'chk_civil_ind') {
              const selAdd = document.getElementById('sel_add_license');
              if (selAdd) selAdd.value = 'need_reselect';
            } else if (id === 'chk_history') {
              const selHist = document.getElementById('sel_history');
              if (selHist) selHist.value = 'need_reselect';
            } else if (el && el.type === 'checkbox') {
              el.checked = true;
            }
          });
        } catch(e) {}
      }

      if (savedCom !== null) {
        const selCom = document.getElementById('sel_com');
        if (selCom) selCom.value = savedCom;
      }

      const savedHist = safeStorage.getItem('civil_nav_history');
      if (savedHist !== null) {
        const selHist = document.getElementById('sel_history') || document.getElementById('sel_hist_grade');
        if (selHist) selHist.value = savedHist;
      }

      const savedAdd = safeStorage.getItem('civil_nav_add_lic');
      if (savedAdd !== null) {
        const selAdd = document.getElementById('sel_add_license') || document.getElementById('sel_add_lic');
        if (selAdd) {
          const addLicMap = {
            'eng_concrete': 'eng_con',
            'eng_material': 'eng_mat',
            'eng_survey': 'eng_sur',
            'ind_material': 'ind_mat'
          };
          const mappedVal = addLicMap[savedAdd] || savedAdd;
          let optionExists = false;
          if (selAdd.options && selAdd.options.length > 0) {
            for (let i = 0; i < selAdd.options.length; i++) {
              if (selAdd.options[i].value === mappedVal) {
                optionExists = true;
                break;
              }
            }
          } else if (!selAdd.options) {
            optionExists = true;
          }
          if (optionExists) {
            selAdd.value = mappedVal;
          } else if (savedAdd !== 'none' && savedAdd !== '') {
            const legacyOpt = document.getElementById('opt_add_legacy_reselect');
            if (legacyOpt) {
              legacyOpt.hidden = false;
              legacyOpt.selected = true;
            }
          }
        }
      }

      const savedCeState = safeStorage.getItem('civil_nav_ce_state');
      if (savedCeState !== null) {
        const selCe = document.getElementById('sel_civil_eng_state');
        if (selCe) selCe.value = savedCeState;
        const chkCe = document.getElementById('chk_civil_eng');
        if (chkCe) chkCe.checked = (savedCeState === 'certified');
      } else {
        if (typeof window.syncCivilEngFromCheckbox === 'function') window.syncCivilEngFromCheckbox();
      }

      const savedSafetyType = safeStorage.getItem('civil_nav_safety_type');
      if (savedSafetyType !== null) {
        const selSafe = document.getElementById('sel_safety_type');
        if (selSafe) selSafe.value = savedSafetyType;
        const chkSafe = document.getElementById('chk_safety');
        if (chkSafe) chkSafe.checked = (savedSafetyType !== 'none');
      } else {
        if (typeof window.syncSafetyFromCheckbox === 'function') window.syncSafetyFromCheckbox();
      }

      const savedCutoffVerify = safeStorage.getItem('civil_nav_cutoff_verify');
      const savedCutoffTarget = safeStorage.getItem('civil_nav_cutoff_verify_target');
      const selCompFinal = document.getElementById('target_company_selector');
      const finalCompKey = (selCompFinal && selCompFinal.value) ? selCompFinal.value : 'ex_corp';
      const selCutoff = document.getElementById('sel_cutoff_verify');
      if (selCutoff) {
        if (savedCutoffVerify === 'verified' && savedCutoffTarget && savedCutoffTarget === finalCompKey) {
          selCutoff.value = 'verified';
          window._cutoffVerifiedTargetKey = finalCompKey;
        } else {
          selCutoff.value = 'unverified';
          window._cutoffVerifiedTargetKey = null;
          if (savedCutoffVerify === 'verified' && !savedCutoffTarget) {
            safeStorage.setItem('civil_nav_cutoff_verify', 'unverified');
          }
        }
      }

      // 3. Render company info box without overwriting restored track/sub-track
      if (typeof window.syncTargetCompanyMetaUI === 'function') {
        window.syncTargetCompanyMetaUI(finalCompKey);
      }
    } finally {
      window._isAppBooting = false;
    }

    calculateScore();
  }
  window.loadSavedChecklist = loadSavedChecklist;
  window.openDetailModal = function(deptId) {
    const dept = DEPARTMENTS.find(d => d.id === deptId);
    if (!dept) return;

    const modalBody = document.getElementById('detail-modal-body');
    if (!modalBody) return;

    const catLabel = (CATEGORIES.find((c) => c.id === dept.cat) || {}).label || '';

    const jobs = dept.jobs.map((j) =>
      `<li class="flex items-start gap-2.5 text-sm sm:text-[14.5px] leading-relaxed text-ink-800">
         <span class="mt-[7px] h-1.5 w-1.5 shrink-0 rounded-full bg-brand-500"></span>
         <span>${esc(j)}</span>
       </li>`
    ).join('');

    const programs = dept.programs.map((p) =>
      `<span class="rounded-lg border border-ink-200 bg-white px-2.5 py-1 text-xs font-semibold text-ink-800 shadow-2xs">${esc(p)}</span>`
    ).join('');

    const keywords = dept.keywords.map((k) =>
      `<li class="flex items-start gap-2 text-xs sm:text-[13.5px] leading-relaxed text-ink-700">
         <span class="text-brand-500 shrink-0">⭐</span><span>${esc(k)}</span>
       </li>`
    ).join('');

    const courses = dept.courses.map((c) =>
      `<span class="rounded-full bg-brand-50 px-2.5 py-1 text-xs sm:text-[12.5px] font-medium text-brand-700 border border-brand-100">${esc(c)}</span>`
    ).join('');

    const gauges = RATING_META.map((m) => gaugeHTML(dept.ratings[m.key], m.label, m.icon, m.key)).join('');

    const tips = dept.tips.map((tip, idx) => `
      <div class="flex items-start gap-3 bg-ink-50/80 p-3.5 sm:p-4 rounded-2xl border border-ink-100 text-xs sm:text-[13.5px] text-ink-800 leading-relaxed">
        <span class="flex h-5 w-5 rounded-full bg-brand-600 text-white font-extrabold text-[11px] items-center justify-center flex-shrink-0 mt-0.5">${idx + 1}</span>
        <div>${tip}</div>
      </div>
    `).join('');

    let returnBanner = '';
    if (window._returnToCivilIntro) {
      returnBanner = `
        <div id="detail-return-intro-banner" class="mb-4 p-3 rounded-xl bg-brand-50 border border-brand-200 flex items-center justify-between gap-3 text-xs sm:text-sm">
          <div class="flex items-center gap-2 text-brand-900 font-bold">
            <i class="fa-solid fa-arrow-left text-brand-600"></i>
            <span>생활 속 토목 안내에서 오셨나요?</span>
          </div>
          <button type="button" onclick="returnToCivilIntroModal();" class="px-3 py-1.5 rounded-lg bg-brand-600 hover:bg-brand-700 text-white font-bold transition shadow-xs cursor-pointer inline-flex items-center gap-1.5 shrink-0">
            <span>생활 속 토목으로 돌아가기</span>
            <i class="fa-solid fa-arrow-turn-up text-xs"></i>
          </button>
        </div>`;
    }

    let practiceBanner = '';
    if (dept.id === 'bridge_struct') {
      practiceBanner = `
        <div class="mt-4 p-4 rounded-2xl bg-brand-50 border border-brand-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <span class="text-xs font-extrabold text-brand-800 block">📐 연계 전공 실습 추천</span>
            <span class="text-xs text-brand-700">KDS 14 20 30 단순보 휨모멘트 및 처짐 손계산 실습서</span>
          </div>
          <a href="#/learn/beam" onclick="closeDetailModal();" class="shrink-0 px-3.5 py-2 rounded-xl bg-brand-600 hover:bg-brand-700 text-white text-xs font-bold transition shadow-soft cursor-pointer inline-flex items-center gap-1">
            <span>손계산 실습 바로가기 →</span>
          </a>
        </div>`;
    }

    modalBody.innerHTML = `
      ${returnBanner}
      <!-- 상단 헤더 (모바일 반응형 2단 분기 & 부서명 말줄임 제거 - Feedback 19) -->
      <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4 pb-3.5 border-b border-ink-100 pr-8 sm:pr-0">
        <div class="flex items-center gap-3 min-w-0">
          <span class="flex h-11 w-11 sm:h-12 sm:w-12 items-center justify-center rounded-2xl bg-brand-50 text-xl sm:text-2xl shadow-xs border border-brand-100 shrink-0">
            ${dept.icon}
          </span>
          <div class="min-w-0 flex-1">
            <div class="flex flex-wrap items-center gap-1.5 sm:gap-2">
              <span class="rounded-full bg-ink-100 px-2 py-0.5 text-[11px] font-bold text-ink-700 shrink-0">${esc(catLabel)}</span>
              <h4 class="text-base sm:text-lg font-black text-ink-900 leading-snug break-keep">${esc(dept.name)}</h4>
            </div>
            <p class="text-xs sm:text-[13px] text-brand-600 font-semibold mt-0.5 break-keep">${esc(dept.tagline)}</p>
          </div>
        </div>
        <div class="flex items-center sm:self-center shrink-0">
          <button type="button" id="btn-bookmark-dept" onclick="saveJobBookmark('${dept.id}', '${esc(dept.name)}')" class="w-full sm:w-auto inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-xl border border-ink-200 bg-white hover:bg-ink-50 text-ink-700 text-xs font-bold transition shadow-2xs cursor-pointer">
            <i class="fa-regular fa-star text-amber-500 shrink-0"></i>
            <span>관심 직무로 저장</span>
          </button>
        </div>
      </div>

      <div class="space-y-4 pr-1 text-left">
        <!-- 1. 부서 개요 및 하는 일 -->
        <div class="rounded-2xl bg-ink-50/70 p-4 border border-ink-100">
          <h5 class="text-xs font-extrabold text-ink-900 mb-1.5 flex items-center gap-1.5">
            <i class="fa-solid fa-circle-info text-brand-500 text-xs"></i>
            <span>부서 역할 및 개요</span>
          </h5>
          <p class="text-sm sm:text-[14.5px] leading-relaxed text-ink-700 break-keep">${esc(dept.summary)}</p>
        </div>

        <!-- 2. 핵심 수행 업무 -->
        <div>
          <h5 class="text-xs font-extrabold text-ink-900 mb-2 flex items-center gap-1.5">
            <i class="fa-solid fa-list-check text-brand-500 text-xs"></i>
            <span>4대 핵심 직무</span>
          </h5>
          <ul class="space-y-2 bg-white p-3.5 sm:p-4 rounded-2xl border border-ink-100">${jobs}</ul>
        </div>

        <!-- 3. 실무 프로그램 & 직무 지표 -->
        <div class="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
          <div class="rounded-2xl border border-ink-100 p-4 bg-white">
            <h5 class="text-xs font-extrabold text-ink-900 mb-2 flex items-center gap-1.5">
              <i class="fa-solid fa-laptop-code text-indigo-500 text-xs"></i>
              <span>실무 사용 프로그램</span>
            </h5>
            <div class="flex flex-wrap gap-1.5">${programs}</div>
          </div>
          <div class="rounded-2xl border border-ink-100 p-4 bg-white">
            <h5 class="text-xs font-extrabold text-ink-900 mb-1 flex items-center gap-1.5">
              <i class="fa-solid fa-chart-simple text-amber-500 text-xs"></i>
              <span>직무 특성 지표 (5점 척도)</span>
            </h5>
            <div class="space-y-2.5 mt-2.5">${gauges}</div>
          </div>
        </div>

        <!-- 4. 연관 전공 과목 -->
        <div class="rounded-2xl bg-white p-4 border border-ink-100">
          <h5 class="text-xs font-extrabold text-ink-900 mb-2 flex items-center gap-1.5">
            <i class="fa-solid fa-book text-brand-500 text-xs"></i>
            <span>연관 학부 과목</span>
          </h5>
          <div class="flex flex-wrap gap-1.5">${courses}</div>
        </div>

        <!-- 5. 적성 매칭 키워드 -->
        <div class="rounded-2xl bg-ink-50/50 p-4 border border-ink-100">
          <h5 class="text-xs font-extrabold text-ink-900 mb-2">⭐ 이런 성향의 학우에게 적극 추천합니다</h5>
          <ul class="space-y-1.5">${keywords}</ul>
        </div>

        <!-- 6. 합격 선배들의 실무 팁 -->
        <div>
          <h5 class="text-xs font-extrabold text-ink-900 mb-2 flex items-center gap-1.5">
            <i class="fa-solid fa-lightbulb text-amber-500 text-xs"></i>
            <span>현직 선배의 실무 조언 &amp; 취업 팁</span>
          </h5>
          <div class="space-y-2.5">${tips}</div>
        </div>

        ${practiceBanner}
      </div>
    `;

    window._lastActiveDetailElement = document.activeElement;
    document.getElementById('detail-modal').classList.remove('hidden');
    if (typeof window.pushActiveModal === 'function') {
      window.pushActiveModal('detail-modal', window.closeDetailModal);
    }
    const _dClose = document.getElementById('detail-modal').querySelector('button');
    if (_dClose) setTimeout(() => _dClose.focus(), 50);
  };

  
  // [v9.5 NEW] 관심 직무 북마크 관리 함수
  function saveJobBookmark(deptId, deptName) {
    let savedBookmarks = [];
    try {
      savedBookmarks = JSON.parse(safeStorage.getItem('civil_nav_bookmarked_depts') || '[]');
      savedBookmarks = window.cnArr(savedBookmarks);
    } catch(e) {
      savedBookmarks = [];
    }

    const existsIndex = savedBookmarks.findIndex(b => b.id === deptId);
    let isNowBookmarked = false;
    if (existsIndex >= 0) {
      savedBookmarks.splice(existsIndex, 1);
      isNowBookmarked = false;
      if (typeof showToast === 'function') {
        showToast('⭐ [' + deptName + '] 관심 직무 저장을 해제했습니다.');
      }
    } else {
      savedBookmarks.push({ id: deptId, name: deptName, savedAt: getLocalDateYMD() });
      isNowBookmarked = true;
      if (typeof showToast === 'function') {
        showToast('⭐ [' + deptName + '] 관심 직무로 저장되었습니다!');
      }
    }
    safeStorage.setItem('civil_nav_bookmarked_depts', JSON.stringify(savedBookmarks));

    const btn = document.getElementById('btn-bookmark-dept');
    if (btn) {
      btn.innerHTML = isNowBookmarked 
        ? '<i class="fa-solid fa-star text-amber-500"></i><span>관심 직무 저장됨</span>'
        : '<i class="fa-regular fa-star text-amber-500"></i><span>관심 직무로 저장</span>';
      btn.className = isNowBookmarked
        ? 'inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-amber-300 bg-amber-50 hover:bg-amber-100 text-amber-900 text-xs font-bold transition shadow-2xs cursor-pointer'
        : 'inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-ink-200 bg-white hover:bg-ink-50 text-ink-700 text-xs font-bold transition shadow-2xs cursor-pointer';
    }

    if (typeof updateMyRecordsModal === 'function') {
      updateMyRecordsModal();
    }
  }
  window.saveJobBookmark = saveJobBookmark;

  // [v9.5 NEW] 부족한 채용요건 이번 주 계획에 담기
  // =============================================================================
  // [v9.6 Institutional Review Ready] 맞춤 주간 준비 과제 선택 & 판정 연동 엔진
  // =============================================================================
  function getMissingRequirementsData(overrideTrack, overrideCompKey, overrideCivilSub) {
    const compSelector = document.getElementById('target_company_selector');
    const track = overrideTrack || window.currentSpecTrack || 'all';
    let compKey = overrideCompKey || (compSelector && compSelector.value) || 'ex_corp';
    const keyToSubMap = { nat_9: 'nat_9', seoul_9: 'loc_9', molit_7: 'nat_7', loc_7: 'loc_7', seoul_7: 'loc_7' };
    const civilSub = overrideCivilSub || (overrideCompKey && keyToSubMap[overrideCompKey]) || window.currentCivilSubTrack || keyToSubMap[compKey] || 'nat_9';
    if (!overrideCompKey && track === 'civil_service' && !['nat_9', 'seoul_9', 'molit_7', 'loc_7', 'seoul_7'].includes(compKey)) {
      const subMap = { nat_9: 'nat_9', loc_9: 'seoul_9', nat_7: 'molit_7', loc_7: 'loc_7' };
      if (subMap[civilSub]) compKey = subMap[civilSub];
    }

    const profile = (typeof getSpecChecklistProfile === 'function')
      ? getSpecChecklistProfile()
      : { civilEngState: 'none', hasCivilEng: false, safetyType: 'none', hasSafety: false, addLicVal: 'none', hasToeic: false, hasSpeaking: false, selHistVal: 'none', hasCom: false, hasGpa: false, hasTool: false, hasIntern: false, isRecognizedEng: false, isRecognizedInd: false };

    const {
      hasCivilEng,
      civilEngState,
      hasSafety,
      safetyType,
      addLicVal,
      addLicGrade,
      addLicItem,
      hasToeic,
      hasSpeaking,
      selHistVal,
      comVal,
      hasCom1,
      hasCom2,
      hasCom,
      hasConstSafety,
      hasIndSafety,
      hasLhCivilEng,
      hasGpa,
      hasTool,
      hasIntern,
      isRecognizedEng,
      isRecognizedInd
    } = profile;

    // Target company name
    let targetName = '선택한 진로 트랙';
    if (typeof TARGET_COMPANY_DB !== 'undefined' && TARGET_COMPANY_DB[compKey]) {
      targetName = TARGET_COMPANY_DB[compKey].name;
    } else if (compKey === 'molit_7' || civilSub === 'molit_7') {
      targetName = '국토교통부 7급 (국가직 일반토목)';
    } else if (compKey === 'nat_9' || civilSub === 'nat_9') {
      targetName = '국가직/지방직 9급 공무원 (일반토목)';
    } else if (track === 'public') {
      targetName = '토목직 공기업';
    } else if (track === 'con') {
      targetName = '대형 건설사 시공직';
    } else if (track === 'des') {
      targetName = '종합 엔지니어링 설계직';
    }

    // [v10.6 Single Source of Truth] RECRUIT_RULES 연동 단일 채용 판정 기준
    const recruitRules = (typeof RECRUIT_RULES !== 'undefined') ? RECRUIT_RULES : ((typeof window !== 'undefined' && window.RECRUIT_RULES) ? window.RECRUIT_RULES : {});
    const rule = (typeof RECRUIT_RULES !== 'undefined' && RECRUIT_RULES[compKey]) ? RECRUIT_RULES[compKey] : (recruitRules[compKey] || null);

    // Direct invocation of canonical single-source evaluation
    const verdict = (typeof evaluateApplication === 'function') 
      ? evaluateApplication(profile, compKey, track, civilSub)
      : { isEligible: true, hasBonus: false };

    const isCivilServant = (track === 'civil' || track === 'civil_service' || compKey === 'molit_7' || compKey === 'loc_7' || compKey === 'nat_9' || compKey === 'seoul_7' || compKey === 'seoul_9');
    const isPublicCorp = (track === 'public' || compKey === 'ex_corp' || compKey === 'lh_corp' || compKey === 'korail' || compKey === 'kr_network');
    const isPrivateCon = (track === 'con' || compKey === 'top_tier' || compKey === 'mid_tier' || compKey === 'const_major');
    const isPrivateDes = (track === 'des' || compKey === 'top_design' || compKey === 'mid_design' || compKey === 'design_major');

    const categorizedTasks = [];

    // [Category 1: 필수 지원 자격 (Mandatory)]
    // Only populated when evaluateApplication says isEligible is FALSE!
    if (!verdict.isEligible) {
      if (compKey === 'ex_corp') {
        if (!hasCivilEng) {
          if (civilEngState === 'final') {
            categorizedTasks.push({
              cat: 'required',
              catLabel: '일정 확인',
              catColor: 'amber',
              text: '토목기사 실기 합격 발표일 및 한국도로공사 자격 인정 마감일정(서류 마감일 2026.09.22) 사전 대조',
              desc: '한국도로공사 지원 필수: 결과 대기 중이므로 합격자 발표일이 공고 자격 인정 기준일 이전인지 확인',
              source: '공고 일정 대조'
            });
          } else {
            categorizedTasks.push({
              cat: 'required',
              catLabel: '지원 필수',
              catColor: 'rose',
              text: '토목기사 응용역학·토질역학 과년도 기출 20제 풀이 및 오답 3개 서브노트 정리',
              desc: '한국도로공사 공채 필수 지원 자격 충족',
              source: '채용요건 보완'
            });
          }
        }
        const hasExLang = profile.hasToeic || profile.hasSpeaking;
        if (!hasExLang) {
          categorizedTasks.push({
            cat: 'required',
            catLabel: '지원 필수',
            catColor: 'rose',
            text: '공인어학(TOEIC 700 · TEPS 264 · TOEIC Speaking IM2 · 영어 OPIc IM1 중 1개 이상) 취득 및 성적 확보',
            desc: '한국도로공사 일반전형 필수 어학 점수 충족 (서류 적격 심사)',
            source: '채용요건 보완'
          });
        }
      } else if (compKey === 'lh_corp') {
        const lhRecLics = (rule && rule.recognizedCivilEngineers) || ['civil_eng', 'const_safety', 'eng_con', 'eng_mat', 'eng_sur', 'eng_rail', 'eng_ocean', 'eng_cadastre', 'eng_geol', 'pe_civil'];
        const hasLhEng = isProfileMatchingLicenseList(profile, lhRecLics);
        if (!hasLhEng) {
          if (hasIndSafety && !hasConstSafety) {
            // [v10.6] 산업안전기사만 있는 경우 LH 직무기사 보완 과제
            categorizedTasks.push({
              cat: 'required',
              catLabel: '지원 필수',
              catColor: 'rose',
              text: '한국토지주택공사(LH) 토목 직무 인정 자격(토목·건설안전·콘크리트·건설재료시험·측량·철도토목·해양공학·지적·응용지질기사 등 9종 또는 기술사) 취득 준비',
              desc: '산업안전기사는 2026년 LH 토목 직무 인정 목록(공고문 12쪽)에 해당하지 않으므로 토목기사/건설안전기사 등 인정 자격 확보 필요',
              source: '채용요건 보완'
            });
          } else
          if (civilEngState === 'final') {
            categorizedTasks.push({
              cat: 'required',
              catLabel: '일정 확인',
              catColor: 'amber',
              text: '토목기사 실기 합격 발표일 및 LH 한국토지주택공사 자격 인정기준일(2026.09.28까지) 사전 대조',
              desc: 'LH 지원 필수: 실기 최종 합격 발표일이 공고 인정기준일(2026.09.28까지, 12쪽) 이전인지 확인',
              source: '공고 일정 대조'
            });
          } else if (profile.addLicGrade === 'industrial') {
            categorizedTasks.push({
              cat: 'required',
              catLabel: '지원 필수',
              catColor: 'rose',
              text: '한국토지주택공사(LH) 지원 필수: 산업기사 외 직무 인정 기사(9종) 또는 기술사(토목기사 또는 건설안전기사 등) 취득 필요',
              desc: 'LH 5급 일반공채 필수 자격: 관련 기사(9종) 또는 기술사 보유 필요 (산업기사는 단독 요건 불충족)',
              source: '채용요건 보완'
            });
          } else if (profile.addLicGrade === 'other') {
            categorizedTasks.push({
              cat: 'verify',
              catLabel: '원문 확인',
              catColor: 'amber',
              text: '한국토지주택공사(LH) 채용공고 원문(12쪽)의 직무 인정 기사 9종·기술사 목록 대조 및 확인',
              desc: '기타 전공 자격은 LH 서류전형 필수 인정 자격 목록(토목/건설안전/콘크리트/철도토목/해양공학/지적/응용지질기사 등) 포함 여부 원문 확인 필요',
              source: '공고 원문 대조'
            });
          } else if (profile.addLicGrade === 'need_reselect') {
            categorizedTasks.push({
              cat: 'required',
              catLabel: '선택 필요',
              catColor: 'amber',
              text: '추가 직무자격 종목 재선택 (이전 기록 종목 확인)',
              desc: '자격 종목이 명확히 선택되어야 공고별 기사 인정 여부를 판정할 수 있습니다',
              source: '입력 확인'
            });
          } else {
            categorizedTasks.push({
              cat: 'required',
              catLabel: '지원 필수',
              catColor: 'rose',
              text: '토목기사(6과목 120문항) 또는 건설안전기사(5과목 100문항) 필기 1회분 모의 풀이 및 과락 점검 (LH 인정 기사 9종·기술사 대비)',
              desc: '한국토지주택공사(LH) 공채 지원 필수 직무자격(기사 9종 또는 기술사) 충족',
              source: '채용요건 보완'
            });
          }
        }
      } else if (compKey === 'molit_7' || compKey === 'loc_7' || compKey === 'seoul_7' || civilSub === 'molit_7' || civilSub === 'nat_7' || civilSub === 'loc_7') {
        if (!hasToeic) {
          categorizedTasks.push({
            cat: 'required',
            catLabel: '지원 필수',
            catColor: 'rose',
            text: '공인어학(TOEIC 700점 이상 등 대체성적) 성적 사전등록 제출 완료',
            desc: '7급 공채 필수 응시자격: 1차시험 전일까지 유효 성적 발표 및 사전등록 필수',
            source: '채용요건 보완'
          });
        }
        if (selHistVal !== 'lv1' && selHistVal !== 'lv2') {
          if (selHistVal === 'lv3') {
            categorizedTasks.push({
              cat: 'required',
              catLabel: '지원 필수',
              catColor: 'rose',
              text: '한국사능력검정시험 심화(3급 ➔ 2급 이상 승급) 성적 확보 및 사전등록',
              desc: '7급 공채 필수 응시자격: 현재 3급 보유 상태이므로 1차시험 전일까지 2급 이상으로 성적 승급 필요',
              source: '채용요건 보완'
            });
          } else {
            categorizedTasks.push({
              cat: 'required',
              catLabel: '지원 필수',
              catColor: 'rose',
              text: '한국사능력검정시험 심화(2급 이상) 성적 사전등록 제출 완료',
              desc: '7급 공채 필수 응시자격: 1차시험 전일까지 유효 성적 공식 사전등록 필요',
              source: '채용요건 보완'
            });
          }
        }
      } else if (compKey === 'safety_major' || track === 'safety') {
        if (!hasSafety) {
          categorizedTasks.push({
            cat: 'verify',
            catLabel: '요건 확인',
            catColor: 'amber',
            text: '안전관리자 자격 기준 확인: 건설안전·산업안전기사 취득 또는 안전 관련 학위 등 타 인정 경로 대조 (산안법 시행령 [별표 4])',
            desc: '현재 입력 정보로는 안전관리자 선임 자격이 확인되지 않습니다. 안전기사 취득 또는 안전 관련 학위·실무경력 등 별표 4의 인정 경로를 확인하세요',
            source: '안전관리자 자격 기준'
          });
        }
        if (hasCivilEng || !hasSafety) {
          categorizedTasks.push({
            cat: 'verify',
            catLabel: '등록 기준',
            catColor: 'amber',
            text: '안전진단전문기관 등록기준(기술인력): 등록 분야(교량·수리 등)·건설기술인 기술등급 및 법정 정밀안전진단 교육 요건 확인',
            desc: '시설물안전법 시행령 [별표 11] 진단기관 기술인력은 토목기사 단독으로 자동 충족되지 않으므로 기관 등록기준상 추가 법정 요건 확인 필수',
            source: '시설물안전법 별표 11'
          });
        }
      } else {
        if (!hasCivilEng && !hasSafety) {
          const isPriv = (compKey === 'const_major' || compKey === 'design_major' || isPrivateCon || isPrivateDes);
          if (civilEngState === 'final') {
            categorizedTasks.push({
              cat: isPriv ? 'recommend' : 'required',
              catLabel: isPriv ? '일정 확인' : '일정 확인',
              catColor: 'amber',
              text: '토목기사 실기 합격 발표일 및 ' + targetName + ' 지원 마감일정 사전 대조',
              desc: isPriv ? (targetName + ' 준비 권장: 실기 결과 발표일과 전형 일정 대조') : (targetName + ' 지원 필수: 결과 발표일과 서류 마감 대조'),
              source: isPriv ? '업계 권장 요건' : '공고 일정 대조'
            });
          } else {
            categorizedTasks.push({
              cat: isPriv ? 'recommend' : 'required',
              catLabel: isPriv ? '준비 권장' : '지원 필수',
              catColor: isPriv ? 'amber' : 'rose',
              text: '토목기사 핵심 과목 기출 20제 풀이 및 오답 서브노트 작성',
              desc: isPriv ? (targetName + ' 업계 대표 권장 요건(서류 경쟁력 강화)') : (targetName + ' 서류 전형 필수 지원 요건 충족'),
              source: isPriv ? '업계 권장 요건' : '채용요건 보완'
            });
          }
        }
      }
    }

    // [Category 2: 서류·가점 우대 (Preferred / Points)]
    if (isCivilServant) {
      if (!hasCivilEng && !isRecognizedEng) {
        if (civilEngState === 'final') {
          categorizedTasks.push({
            cat: 'bonus',
            catLabel: '일정 확인',
            catColor: 'amber',
            text: '토목기사 실기 합격 발표일 및 공무원 채용시험 가산점 등록 마감일정 사전 대조',
            desc: '토목직 공무원 5% 가산점: 실기 합격 발표일과 지자체/인사처 가산점 등록 기간 대조',
            source: '공고 일정 대조'
          });
        } else if (isRecognizedInd) {
          const is9thGrade = (compKey === 'seoul_9' || compKey === 'nat_9' || (!compKey.includes('7') && (civilSub === 'nat_9' || civilSub === 'loc_9')));
          const activeCivilRule = rule || (is9thGrade ? recruitRules.seoul_9 : recruitRules.molit_7) || {};
          const engRate = activeCivilRule.statutoryBonuses?.engineer?.rate ?? 5;
          const indRate = activeCivilRule.statutoryBonuses?.industrial?.rate ?? (is9thGrade ? 5 : 3);
          if (indRate >= engRate) {
            // 산업기사 가산비율이 기사와 동일한 경우(예: 9급 5% == 5%) 불필요한 상향 과제를 부과하지 않음
          } else {
            // 산업기사 가산비율이 기사보다 낮은 경우(예: 7급 3% -> 5%) 상향 과제 생성
            categorizedTasks.push({
              cat: 'bonus',
              catLabel: '가점 상향',
              catColor: 'purple',
              text: `토목기사 필기 기출 풀이로 7급 가산점 상향(${indRate}% ➔ ${engRate}%) 대비`,
              desc: `현재 기준 산업기사(${indRate}%) 보유: 기사 취득 시 만점의 ${engRate}%로 가산점 상향 가능`,
              source: '가산점 상향'
            });
          }
        } else {
          const is9thGrade = (compKey === 'seoul_9' || compKey === 'nat_9' || (!compKey.includes('7') && (civilSub === 'nat_9' || civilSub === 'loc_9')));
          const activeCivilRule = rule || (is9thGrade ? recruitRules.seoul_9 : recruitRules.molit_7) || {};
          const engRate = activeCivilRule.statutoryBonuses?.engineer?.rate ?? 5;
          categorizedTasks.push({
            cat: 'bonus',
            catLabel: `가점 ${engRate}%`,
            catColor: 'purple',
            text: `토목기사 필기 기출 1회분(120문항) 또는 1개년(3회분 360문항) 풀이로 공무원 ${engRate}% 가산점 대비`,
            desc: `공채 필기시험 매 과목 40% 이상 득점자 대상 만점의 ${engRate}% 법정 가산`,
            source: '가산점 확보'
          });
        }
      }
    } else if (isPublicCorp) {
      if (compKey === 'lh_corp' && profile.hasPeCivil) {
        categorizedTasks.push({
          cat: 'verify',
          catLabel: '기술사 우대 확인',
          catColor: 'purple',
          text: 'LH 채용공고 원문(12·18·19쪽)에서 보유 기술사 종목의 인정 여부 및 서류전형 면제·필기/면접 가점 조건 직접 대조',
          desc: '한국토지주택공사(LH) 인정 기술사는 일반 기사 9종의 30배수 정량평가와 달리 별도 우대전형이 적용되므로 원문 대조 필요',
          source: '기술사 별도 우대전형 확인'
        });
      }
      const isExCorp = (compKey === 'ex_corp');
      const isKorail = (compKey === 'korail');
      if (isKorail) {
        if (!profile.hasToeic) categorizedTasks.push({ cat: 'bonus', catLabel: '서류 40점', catColor: 'purple', text: 'TOEIC 850점 목표로 이번 주 LC·RC 모의고사 1회 풀고 약한 파트 1개 정하기', desc: '코레일 토목 서류 100점 중 어학 40점: 850점 이상 만점, 미만은 점수 ÷ 850 × 40', source: '코레일 사전예고' });
        if (!hasCivilEng) categorizedTasks.push({ cat: 'bonus', catLabel: '서류 60점', catColor: 'purple', text: '토목기사 기출 1회분 풀고 과목별 점수 적기', desc: '코레일 토목 서류 100점 중 자격증 60점: 기사 원점수 4점(2026 상반기 가점 기준), 원점수 합계에 3을 곱함', source: '코레일 사전예고' });
        else if (profile.addLicVal !== 'eng_rail') categorizedTasks.push({ cat: 'bonus', catLabel: '철도 직무', catColor: 'purple', text: '철도토목기사 시험 과목과 2027년 시험일정 확인하기', desc: '철도 직무 자격증은 일반 자격증과 별도로 최대 2개(원점수 8점)까지 반영', source: '코레일 사전예고' });
        categorizedTasks.push({ cat: 'recommend', catLabel: '필기 10문항', catColor: 'blue', text: '철도산업발전기본법·한국철도공사법·철도사업법 목차 읽고 자주 나오는 조문 5개 정리', desc: '코레일 필기 70문항 중 철도법령 10문항 (2026 상반기 기준)', source: '실무역량 강화' });
      }
      if (!hasSafety) {
        categorizedTasks.push({
          cat: 'bonus',
          catLabel: isExCorp ? '필기 부가가점' : '가점·우대',
          catColor: 'purple',
          text: '건설안전기사 1개년 기출 1회분(100제) 채점 및 오답 체크 (가점·쌍기사 대비)',
          desc: isExCorp
            ? '한국도로공사 필기전형 부가가점(공고 별첨 기준표 확인) 및 주요 SOC 공기업 안전 직무 우대 대비'
            : (targetName + ' 서류전형 직무 가산점 및 안전 직무 우대 확보'),
          source: isExCorp ? '필기 부가가점 확인' : '가산점 확보'
        });
      }
      if (selHistVal === 'none' && !(isKorail && hasCom)) {   // 코레일은 공통직무 자격증 1개만 반영
        categorizedTasks.push({
          cat: 'bonus',
          catLabel: isExCorp ? '필기 부가가점' : '가점·우대',
          catColor: 'purple',
          text: '한국사능력검정시험 근현대사 기출 25제 풀이 및 빈출 키워드 5개 서브노트 정리',
          desc: isExCorp
            ? '한국도로공사 필기전형 부가가점(공고 별첨 기준표 확인) 및 주요 공기업 가산점 확보'
            : (targetName + ' 서류전형 가산점 확보'),
          source: isExCorp ? '필기 부가가점 확인' : '가산점 확보'
        });
      }
      if (comVal === 'need_reselect') {
        categorizedTasks.push({
          cat: 'verify',
          catLabel: '선택 필요',
          catColor: 'amber',
          text: '기존 IT 자격 보유 기록 확인 — 컴활 1급 / 사무자동화산업기사 / 컴활 2급 중 보유 자격을 다시 선택해 주세요',
          desc: '이전 기록의 종목을 임의 확정하지 않도록 상단 사무자동화/컴활 드롭다운에서 보유 급수를 재선택 필요',
          source: '입력 확인'
        });
      } else if (!hasCom && !isKorail) {
        categorizedTasks.push({
          cat: 'bonus',
          catLabel: isExCorp ? '필기 부가가점' : '가점·우대',
          catColor: 'purple',
          text: '컴퓨터활용능력 1급 스프레드시트 계산작업 기출 10제 실습 및 함수 공식 정리',
          desc: isExCorp
            ? '한국도로공사 필기전형 부가가점(공고 별첨 기준표 확인) 및 주요 공기업 공통 가산점 확보'
            : (targetName + ' 공통 서류 가산점(1~2점) 확보'),
          source: isExCorp ? '필기 부가가점 확인' : '가산점 확보'
        });
      }
    } else if (isPrivateCon) {
      if (!hasSafety) {
        categorizedTasks.push({
          cat: 'bonus',
          catLabel: '직무 우대',
          catColor: 'purple',
          text: '건설안전기사 산업안전보건법령 기출 50제 풀이 (시공 현장 안전직무 우대)',
          desc: targetName + ' 시공·안전 직무 채용 시 우대 자격 확보',
          source: '우대요건 충족'
        });
      }
    }

    // [Category 3: 개인 권장 과제 (Recommended)]
    if (isPrivateDes || track === 'des') {
      categorizedTasks.push({
        cat: 'recommend',
        catLabel: '개인 권장',
        catColor: 'blue',
        text: 'AutoCAD 기본 단면 예제 1개 작도 후 dwg/PDF 저장 및 MIDAS Civil 단순보 튜토리얼 실습',
        desc: '종합설계사 기술면접 및 실무 역량 어필 핵심 툴 실습',
        source: '실무역량 강화'
      });
      categorizedTasks.push({
        cat: 'recommend',
        catLabel: '개인 권장',
        catColor: 'blue',
        text: '전공 캡스톤 디자인 설계도면 및 구조계산서 5페이지 요약본 PDF 바인딩',
        desc: '설계사 면접관 대상 전공 수행 역량 증명 포트폴리오 준비',
        source: '실무역량 강화'
      });
    } else if (isPrivateCon || track === 'con') {
      categorizedTasks.push({
        cat: 'recommend',
        catLabel: '개인 권장',
        catColor: 'blue',
        text: '교량 하부공 CPM 공정표 작성 가이드(주공정선 산출 및 지연 대책 수립) 확인',
        desc: '시공 면접 대비 실무 직무수행 역량 어필',
        source: '실무역량 강화'
      });
    } else {
      categorizedTasks.push({
        cat: 'recommend',
        catLabel: '개인 권장',
        catColor: 'blue',
        text: '단순보 등분포하중 해석 실습 1회 수행 후 최대 모멘트 계산 결과 기록',
        desc: '토목공학 기초 전공역량 및 기술면접 기본기 완성',
        source: '실무역량 강화'
      });
    }

    // [Category 4: 공고 원문 확인 필요 (Verification)]
    if (compKey === 'lh_corp' && !profile.cutoffVerified) {
      categorizedTasks.push({
        cat: 'verify',
        catLabel: '기준일 확인',
        catColor: 'amber',
        text: 'LH 공식 공고문(12·14쪽) 인정기준일(2026.09.28) 이전 자격 최종합격 발표 여부 및 어학 유효기간(최종합격 발표일까지 유효·사전등록) 대조',
        desc: '자격 종류 일치와 별개로 취득일·발표일(2026.09.28 기준) 및 어학 유효기간 충족 여부를 확인해야 최종 적격 판정이 가능합니다',
        source: 'LH 공고문 12·14쪽'
      });
    } else if (compKey === 'ex_corp' && !profile.cutoffVerified) {
      categorizedTasks.push({
        cat: 'verify',
        catLabel: '기준일·회차 확인',
        catColor: 'amber',
        text: '한국도로공사 차기 공채 접수 마감일 기준 토목기사 최종합격 여부 및 공인어학 유효기간 대조 (2026 하반기 공고는 2026.09.22 접수 마감 회차)',
        desc: '연결된 2026 하반기 공고는 접수가 끝난 회차이므로 실제 지원 회차의 자격·어학 인정 기준일을 확인하세요',
        source: '공고 기준일 대조'
      });
    }
    categorizedTasks.push({
      cat: 'verify',
      catLabel: '원문 확인',
      catColor: 'amber',
      text: targetName + ' 최신 채용공고 원문 세부 일정 및 어학/자격 사전등록 유효기간 대조',
      desc: '공고 회차별 마감 시한 및 인정 기관 규정 확인',
      source: '공고 원문 대조'
    });

    return { targetName, categorizedTasks };
  }
  window.getMissingRequirementsData = getMissingRequirementsData;

  function applyTasksToPlanner(tasksToAdd) {
    let customList = [];
    try {
      customList = JSON.parse(safeStorage.getItem('civil_nav_planner_custom') || '[]');
      customList = window.cnArr(customList);
    } catch(e) {
      customList = [];
    }

    let currentFocusCount = (typeof getTotalFocusCount === 'function')
      ? getTotalFocusCount()
      : ((typeof getAllFocusItems === 'function') ? getAllFocusItems().length : 0);

    let addedCount = 0;
    tasksToAdd.forEach(item => {
      const text = typeof item === 'string' ? item : item.text;
      const source = (typeof item === 'object' && item.source) ? item.source : '채용요건 보완';
      if (!customList.some(c => c.text === text)) {
        const canStar = currentFocusCount < 3;
        if (canStar) currentFocusCount++;
        customList.push({
          id: 'custom_' + Date.now() + '_' + Math.random().toString(36).substring(2, 7),
          text: text,
          done: false,
          star: canStar,
          source: source,
          date: getLocalDateYMD()
        });
        addedCount++;
      }
    });

    safeStorage.setItem('civil_nav_planner_custom', JSON.stringify(customList));
    safeStorage.setItem('civil_nav_last_action', 'planner');

    if (typeof window.renderPlannerChecklist === 'function') {
      window.renderPlannerChecklist();
    }
    if (typeof window.updateHeroResumeStatus === 'function') {
      window.updateHeroResumeStatus();
    }

    return { addedCount, totalTasks: customList.length };
  }
  window.applyTasksToPlanner = applyTasksToPlanner;

  function openMissingRequirementsModal(evaluatedData) {
    const modal = document.getElementById('missing-requirements-modal');
    if (!modal) return;

    const data = evaluatedData || getMissingRequirementsData();
    const descEl = document.getElementById('missing-req-modal-target-desc');
    if (descEl) {
      descEl.textContent = "🎯 '" + data.targetName + "' 분석 결과입니다. 이번 주 집중할 과제를 선택하세요.";
    }

    const container = document.getElementById('missing-req-items-container');
    if (container) {
      if (!data.categorizedTasks || data.categorizedTasks.length === 0) {
        container.innerHTML = '<div class="p-6 text-center rounded-2xl bg-emerald-50 border border-emerald-200"><span class="text-2xl mb-2 block">🎉</span><p class="font-extrabold text-sm text-emerald-900">축하합니다! 대표 필수 요건을 모두 갖추었습니다.</p><p class="text-xs text-emerald-700 mt-1">준비 계획표에서 전공 역량 강화 과제를 이어가세요.</p></div>';
      } else {
        let html = '';
        data.categorizedTasks.forEach((task, idx) => {
          const badgeBg = task.cat === 'required' ? 'bg-rose-100 text-rose-700 border-rose-200' :
                          task.cat === 'bonus' ? 'bg-purple-100 text-purple-700 border-purple-200' :
                          'bg-blue-100 text-blue-700 border-blue-200';
          html += '<label class="flex items-start gap-3 p-3.5 rounded-2xl border border-ink-100 bg-ink-50/50 hover:bg-ink-50 cursor-pointer transition">' +
            '<input type="checkbox" name="missing_req_item" value="' + idx + '" checked class="mt-1 h-4 w-4 rounded border-ink-300 text-brand-600 focus:ring-brand-500 cursor-pointer" />' +
            '<div class="flex-1 min-w-0">' +
              '<div class="flex items-center gap-2 mb-1">' +
                '<span class="px-2 py-0.5 rounded-md text-3xs font-black uppercase border ' + badgeBg + '">' + task.catLabel + '</span>' +
                '<span class="text-2xs text-ink-400 font-medium">' + task.source + '</span>' +
              '</div>' +
              '<p class="text-xs sm:text-sm font-bold text-ink-900 leading-snug">' + escapeHtml(task.text) + '</p>' +
              '<p class="text-2xs sm:text-xs text-ink-500 mt-0.5 leading-relaxed">' + escapeHtml(task.desc) + '</p>' +
            '</div>' +
          '</label>';
        });
        container.innerHTML = html;
      }
    }

    window._currentMissingRequirements = data.categorizedTasks || [];

    if (typeof openModal === 'function') {
      openModal('missing-requirements-modal', closeMissingRequirementsModal);
    } else {
      modal.classList.remove('hidden');
      if (typeof window.pushActiveModal === 'function') {
        window.pushActiveModal('missing-requirements-modal', closeMissingRequirementsModal);
      }
    }
  }
  window.openMissingRequirementsModal = openMissingRequirementsModal;

  function closeMissingRequirementsModal() {
    if (typeof closeModal === 'function') {
      closeModal('missing-requirements-modal');
    } else {
      const modal = document.getElementById('missing-requirements-modal');
      if (modal) modal.classList.add('hidden');
      if (typeof window.removeActiveModal === 'function') {
        window.removeActiveModal('missing-requirements-modal');
      }
    }
  }
  window.closeMissingRequirementsModal = closeMissingRequirementsModal;

  function confirmAddMissingRequirements() {
    const container = document.getElementById('missing-req-items-container');
    if (!container) return;

    const checkedBoxes = container.querySelectorAll('input[name="missing_req_item"]:checked');
    const allTasks = window._currentMissingRequirements || [];
    const selectedTasks = [];

    checkedBoxes.forEach(cb => {
      const idx = parseInt(cb.value, 10);
      if (allTasks[idx]) {
        selectedTasks.push(allTasks[idx]);
      }
    });

    if (selectedTasks.length === 0) {
      if (typeof showToast === 'function') {
        showToast('⚠️ 담을 과제를 최소 1개 이상 선택해 주세요.');
      }
      return;
    }

    const res = applyTasksToPlanner(selectedTasks);
    closeMissingRequirementsModal();

    if (typeof showToast === 'function') {
      showToast('📝 선택한 ' + res.addedCount + '개 과제가 이번 주 집중 실행 계획에 담겼습니다!');
    }

    navigateToPlannerSection();
  }
  window.confirmAddMissingRequirements = confirmAddMissingRequirements;

  function navigateToPlannerSection() {
    const targetHash = '#/careers/paths#action-planner';
    window.location.hash = targetHash;
    try {
      if (typeof window.switchView === 'function') {
        window.switchView('careers');
      }
    } catch(e) {}
    setTimeout(function() {
      try {
        if (typeof scrollToSubSection === 'function') {
          scrollToSubSection('action-planner', 'smooth');
        } else {
          const el = document.getElementById('action-planner');
          if (el && typeof el.scrollIntoView === 'function') {
            el.scrollIntoView({ behavior: 'smooth', block: 'start' });
          }
        }
      } catch(e) {}
    }, 100);
  }
  window.navigateToPlannerSection = navigateToPlannerSection;

  function addMissingRequirementsToPlanner(selectedTasks) {
    if (Array.isArray(selectedTasks)) {
      return applyTasksToPlanner(selectedTasks);
    }

    const { targetName, categorizedTasks } = getMissingRequirementsData();

    // Headless test environment fallback
    const isHeadless = (typeof window !== 'undefined' && (!window.navigator || !window.navigator.userAgent));
    if (isHeadless) {
      return applyTasksToPlanner(categorizedTasks);
    }

    // Interactive UI
    openMissingRequirementsModal({ targetName, categorizedTasks });
  }
  window.addMissingRequirementsToPlanner = addMissingRequirementsToPlanner;

  // [v10.0 UPDATED] 실습 결과 복습 노트 저장 & 계획표 이동 (실시간 재검산 및 로컬 날짜 통일)
  function saveLabCompletionRecord(labType, labTitle, details) {
    const now = new Date();
    const dateStr = (typeof getLocalDateYMD === 'function') ? getLocalDateYMD(now) : now.toISOString().substring(0, 10);
    const timeStr = now.toTimeString().substring(0, 5);

    // 1) Persistent history in safeStorage
    let labRecords = [];
    try {
      labRecords = JSON.parse(safeStorage.getItem('civil_nav_lab_records') || '[]');
      labRecords = window.cnArr(labRecords);
    } catch(e) {
      labRecords = [];
    }

    let recordDetails = details || null;
    if (!recordDetails && labType === 'beam') {
      const curI = (document.getElementById('solver_input_I')?.value || '').trim();
      const curV = (document.getElementById('solver_input_V')?.value || '').trim();
      const curM = (document.getElementById('solver_input_M')?.value || '').trim();
      const curDef = (document.getElementById('solver_input_def')?.value || '').trim();
      const curDef600 = (document.getElementById('solver_input_def600')?.value || '').trim();
      const nI = parseFloat(curI), nV = parseFloat(curV), nM = parseFloat(curM), nDef = parseFloat(curDef), nDef600 = parseFloat(curDef600);
      const isStillValidPass = (
        !isNaN(nI) && nI >= 3.09e9 && nI <= 3.16e9 &&
        !isNaN(nV) && nV >= 59.4 && nV <= 60.6 &&
        !isNaN(nM) && nM >= 89.1 && nM <= 90.9 &&
        !isNaN(nDef) && nDef >= 4.27 && nDef <= 4.37 &&
        !isNaN(nDef600) && nDef600 >= 2.45 && nDef600 <= 2.55
      );
      if (!isStillValidPass) {
        if (typeof showToast === 'function') {
          showToast('⚠️ 입력값이 변경되었거나 정답 범위를 벗어났습니다. [실시간 정답 및 오차 진단하기]로 먼저 재검산해 주세요.');
        }
        return false;
      }
      const curSnap = [curI, curV, curM, curDef, curDef600].join('|');
      if (window._lastSavedBeamSnapshot === curSnap && labRecords.length > 0 && labRecords[0].type === 'beam') {
        if (typeof showToast === 'function') {
          showToast('ℹ️ 동일한 단순보 실습 결과가 이미 저장되어 있습니다. 계획표로 이동합니다.');
        }
        navigateToPlannerSection();
        return false;
      }
      window._lastSavedBeamSnapshot = curSnap;
      recordDetails = window._beamVerifiedValues || {
        I: curI,
        V: curV,
        M: curM,
        def: curDef,
        def600: curDef600,
        status: '완주 (5개 전원 정답)'
      };
    } else if (labType === 'cpm') {
      // (v21: CPM 실습 제거에 따른 완주 레코드 안전 무효화)
      return false;
    }

    // 누적 완주 횟수 별도 카운터 분리 관리 (10개 슬라이스 무관)
    let totalCount = parseInt(safeStorage.getItem('civil_nav_lab_total_count') || '0', 10);
    if (isNaN(totalCount) || totalCount < labRecords.length) {
      totalCount = labRecords.length;
    }
    totalCount += 1;
    safeStorage.setItem('civil_nav_lab_total_count', String(totalCount));

    labRecords.unshift({
      id: 'lab_' + Date.now(),
      type: labType,
      title: labTitle,
      date: dateStr + ' ' + timeStr,
      timestamp: Date.now(),
      details: recordDetails
    });
    if (labRecords.length > 10) labRecords = labRecords.slice(0, 10);
    safeStorage.setItem('civil_nav_lab_records', JSON.stringify(labRecords));

    // 2) Review task in custom planner
    let savedCustom = [];
    try {
      savedCustom = JSON.parse(safeStorage.getItem('civil_nav_planner_custom') || '[]');
      savedCustom = window.cnArr(savedCustom);
    } catch(e) {
      savedCustom = [];
    }

    const taskText = '[' + (labType === 'cpm' ? 'CPM 공정표' : '단순보 해석') + ' 실습 복습] ' + labTitle + ' - 핵심 공식 및 KDS/기출 서브노트 정리';
    if (!savedCustom.some(c => c.text === taskText)) {
      savedCustom.push({
        id: 'custom_' + Date.now() + '_' + Math.random().toString(36).substring(2, 7),
        text: taskText,
        done: false,
        star: true,
        source: '전공 실습 완주',
        date: dateStr
      });
      safeStorage.setItem('civil_nav_planner_custom', JSON.stringify(savedCustom));
    }
    safeStorage.setItem('civil_nav_last_action', 'planner');

    if (typeof window.renderPlannerChecklist === 'function') {
      window.renderPlannerChecklist();
    }
    if (typeof window.updateHeroResumeStatus === 'function') {
      window.updateHeroResumeStatus();
    }

    if (typeof showToast === 'function') {
      showToast('📝 이번 주 복습 과제에 추가되었습니다! 계획표로 이동합니다.');
    }

    navigateToPlannerSection();

    if (typeof window.updateMyRecordsModalData === 'function') {
      window.updateMyRecordsModalData();
    }
  }
  window.saveLabCompletionRecord = saveLabCompletionRecord;


  window.closeDetailModal = function() {
    document.getElementById('detail-modal').classList.add('hidden');
    if (typeof window.removeActiveModal === 'function') {
      window.removeActiveModal('detail-modal');
    }
    if (!window._activeModalStack || window._activeModalStack.length === 0) {
      document.body.style.overflow = '';
    }
    if (window._lastActiveDetailElement && typeof window._lastActiveDetailElement.focus === 'function') {
      window._lastActiveDetailElement.focus();
      window._lastActiveDetailElement = null;
    }
  };

  
  /* ------------------------------------------------------------------
   * 7. 12문항 6축 다면 진로 선호 탐색 엔진 (v4.5 Verified)
   * ------------------------------------------------------------------ */

  // 12문항 진로 선호 탐색 문항 데이터 (자체 선호도 탐색용: 생활 조건 3, 업무 적성 4, 가치관·소통 3, 준비 방식 2)
  const QUIZ_QUESTIONS = [
    // [영역 1: 생활 조건]
    {
      step: 1,
      tag: '생활 조건 (1/3)',
      title: 'Q1. 전국 및 해외 공사 현장으로 2~3년마다 거주지를 옮기는 순환근무를 얼마나 감수할 수 있습니까?',
      subtitle: '커리어 동안 매일 살아갈 주거 안정성과 거주지 선호도',
      options: [
        { val: 1, score: 1, icon: '🏠', title: '절대 불가 (수도권 / 연고지 본사 출퇴근 필수)', desc: '가족·친구·생활권이 보장되는 도심 오피스 상주가 무엇보다 최우선' },
        { val: 2, score: 2, icon: '🏙️', title: '가급적 수도권/광역시 선호 (잦은 이동 비선호)', desc: '오지나 산간벽지는 피하고, 최소한 광역시급 도심지 근무 희망' },
        { val: 3, score: 3, icon: '🚗', title: '필요하다면 1~2회 정도는 현장 순환 감수 가능', desc: '커리어 초반 경력이나 배치를 위해 일정 기간 순환근무 수용' },
        { val: 4, score: 4, icon: '🗺️', title: '회사 발령이라면 전국 어디든 이동 상관없음', desc: '새로운 지역 생활에 거부감이 없고 적응력이 빠른 편' },
        { val: 5, score: 5, icon: '✈️', title: '대환영! 전국 및 해외 현장을 누비며 일하고 싶음', desc: '역동적인 현장 라이프와 해외 프로젝트 근무에 심장이 뜀' }
      ]
    },
    {
      step: 2,
      tag: '생활 조건 (2/3)',
      title: 'Q2. 아침 7시 조기 출근(TBM)이나 프로젝트 마감에 따른 집중 야근을 어느 정도 수용할 수 있습니까?',
      subtitle: '출퇴근 규칙성과 일과 후 저녁 워라밸에 대한 솔직한 성향',
      options: [
        { val: 1, score: 1, icon: '🌿', title: '야근 지양 (정시 퇴근과 예측 가능한 일과 최우선)', desc: '정시 퇴근 후 온전히 개인 여가와 휴식을 누리는 삶 지향 (단, 기관별 비상근무 제외)' },
        { val: 2, score: 2, icon: '⏰', title: '가끔의 야근은 가능하나, 새벽 출근/주말 근무는 사절', desc: '통상적인 업무 범위 내에서 예측 가능한 스케줄 유지 희망' },
        { val: 3, score: 3, icon: '💼', title: '과업 납품 마감이나 긴급 공정 시즌에는 수용 가능', desc: '평상시엔 규칙적이어도 피크 시즌 집중 몰입 근무는 이해' },
        { val: 4, score: 4, icon: '🔥', title: '프로젝트 성공을 위해서라면 야근·조기출근도 감수', desc: '성취감과 프로젝트 완성을 위해 시간과 에너지를 기꺼이 투입' },
        { val: 5, score: 5, icon: '💪', title: '전면 수용! 고강도 몰입 근무와 그에 상응하는 보상 선호', desc: '근무 강도가 세더라도 빠른 성장과 확실한 대가가 따르면 만족' }
      ]
    },
    {
      step: 3,
      tag: '생활 조건 (3/3)',
      title: 'Q3. 몸이 고되고 이동이 많더라도 \'높은 초봉과 현장수당\'이 60세 정년보다 더 중요합니까?',
      subtitle: '초기 빠른 자산 형성 vs 장기적 고용 안정성 가치관',
      options: [
        { val: 1, score: 1, icon: '🛡️', title: '정년 60세 고용 안정성 최우선 (공기업/공무원형)', desc: '초봉이 다소 낮아도 잘릴 걱정 없이 평생 안정된 직장 선호' },
        { val: 2, score: 2, icon: '⚖️', title: '안정성과 워라밸 우선 (약간의 급여 양보 가능)', desc: '과도한 경쟁보다 완만한 호봉제 상승과 안정된 복지 중시' },
        { val: 3, score: 3, icon: '🤝', title: '급여와 안정성의 균형이 잘 잡힌 직장 희망', desc: '적정 수준의 업계 평균 연봉과 적절한 직장 지속성' },
        { val: 4, score: 4, icon: '💰', title: '20~30대 높은 연봉과 빠른 종잣돈 마련 우선', desc: '젊을 때 바짝 벌어서 30대 초반 시드머니를 빠르게 구축 희망' },
        { val: 5, score: 5, icon: '💵', title: '초기 현금보상 및 성과 인센티브 선호 (시공/금융형)', desc: '숙식 지원과 현장수당을 바탕으로 입사 초기 몇 년 안에 목돈(종잣돈) 마련을 지향' }
      ]
    },

    // [영역 2: 업무 적성]
    {
      step: 4,
      tag: '업무 적성 (1/4)',
      title: 'Q4. 하루 대부분(7~8시간)을 듀얼 모니터 앞에서 CAD 도면 및 수치해석 툴과 씨름하는 업무가 잘 맞습니까?',
      subtitle: '컴퓨터 기반 기술 분석 vs 야외 실물 현장 활동성',
      options: [
        { val: 1, score: 1, icon: '🏃', title: '실내 상주 비선호 (장시간 실내 업무보다 현장 활동 선호)', desc: '책상 앞 전산 작업보다 현장에서 직접 시설물을 확인하고 움직이는 업무 선호' },
        { val: 2, score: 2, icon: '⛅', title: '오피스에만 갇혀 있기보다 현장 출장이 섞인 업무 선호', desc: '실내 검토와 실물 확인이 5:5로 균형 잡힌 업무 스타일' },
        { val: 3, score: 3, icon: '💻', title: '필요하다면 특별한 거부감 없이 묵묵히 수행 가능', desc: '업무 도구로서 CAD나 프로그램을 성실하게 다룸' },
        { val: 4, score: 4, icon: '📐', title: '혼자 몰입해서 도면 치고 모델링 해석하는 시간이 즐거움', desc: '컴퓨터로 구조물과 지반의 거동을 시뮬레이션할 때 흥미를 느낌' },
        { val: 5, score: 5, icon: '🔬', title: '완벽히 적성에 맞음 (정밀 수치해석 기술 장인 지향)', desc: 'MIDAS, Civil 3D 등 툴을 마스터해 대체불가 기술력을 쌓고 싶음' },
        { val: 0, score: null, isUnknown: true, icon: '🌱', title: '아직 경험이 없어 잘 모르겠어요 (점수 산출에서 제외 · 입학 준비생·저학년 선택 가능)', desc: 'CAD 도면이나 구조해석 프로그램을 아직 다뤄보지 않았다면 선택하세요. 3점(중간값)으로 계산하지 않고 해당 문항을 점수 산출에서 제외(응답 문항 가중평균 적용)합니다.' }
      ]
    },
    {
      step: 5,
      tag: '업무 적성 (2/4)',
      title: 'Q5. 현장에서 협력업체 담당자·숙련 작업자들과 소통하며 공정 일정을 조율하고 작업을 지시하는 일이 편안합니까?',
      subtitle: '현장 시공관리 및 대인 소통·조율 선호',
      options: [
        { val: 1, score: 1, icon: '🎧', title: '극도로 부담스럽고 기 빨림 (독립적 기술 연구 희망)', desc: '사람 상대보다 컴퓨터 데이터나 보고서에 집중하는 환경이 편함' },
        { val: 2, score: 2, icon: '🤐', title: '현장 실무자 및 다직종 협업보다 조용한 분석·연구 환경을 선호함', desc: '수평적이고 정적인 전문 기술 조직에서 독립적 과업 수행 선호' },
        { val: 3, score: 3, icon: '👌', title: '공적인 업무 관계라면 무난하게 대화하고 지시 가능', desc: '프로답게 매뉴얼과 절차에 입각하여 필요 소통 수행' },
        { val: 4, score: 4, icon: '🗣️', title: '사람들과 어울리며 주도적으로 지시하고 리드하는 것을 즐김', desc: '현장 분위기를 장악하고 사람의 마음을 얻어 일정을 당기는 데 보람' },
        { val: 5, score: 5, icon: '🎖️', title: '현장 총괄 관리 엔지니어 (조율과 통솔 중심의 현장 리더형)', desc: '숙련된 기능공의 경험을 존중하고 시방서와 도면을 근거로 공정을 이끄는 리더' },
        { val: 0, score: null, isUnknown: true, icon: '🌱', title: '아직 경험이 없어 잘 모르겠어요 (점수 산출에서 제외 · 입학 준비생·저학년 선택 가능)', desc: '건설 현장이나 다직종 협업 환경을 아직 경험해보지 못했다면 선택하세요. 3점(중간값)으로 계산하지 않고 해당 문항을 점수 산출에서 제외(응답 문항 가중평균 적용)합니다.' }
      ]
    },
    {
      step: 6,
      tag: '업무 적성 (3/4)',
      title: 'Q6. 국토부 표준시방서, 인허가 조례, 법령 매뉴얼, 공문서·계약서 검토 업무에 거부감이 없습니까?',
      subtitle: '공학적 계산 외에 규정·제도·인허가 문서를 다루는 행정 적성',
      options: [
        { val: 1, score: 1, icon: '🤯', title: '공문서·법령 보기만 해도 머리 아픔 (수식·도면만 보고 싶음)', desc: '딱딱한 행정 절차나 계약서 문구 해석을 극도로 기피' },
        { val: 2, score: 2, icon: '📄', title: '약간 지루하지만 맡겨진다면 규정에 맞춰 검토 가능', desc: '적극적으로 즐기진 않지만 실무적으로 필요한 부분은 처리' },
        { val: 3, score: 3, icon: '📑', title: '원칙과 기준을 찾아가며 논리적으로 문서를 정리하는 편', desc: '시방서와 기준에 맞추어 도서와 서류의 근거를 마련' },
        { val: 4, score: 4, icon: '⚖️', title: '법령과 지침에 근거해 명확하고 공정하게 일하는 업무가 맞음', desc: '발주처 입장에서 인허가 적법성을 따지고 관리하는 데 강점' },
        { val: 5, score: 5, icon: '🏛️', title: '최고로 편안함 (복잡한 역학보다 법률/인허가/공문서 기획이 쉬움)', desc: '공공기관 사업 총괄이나 인허가 행정 기획에서 최고의 역량 발휘' },
        { val: 0, score: null, isUnknown: true, icon: '🌱', title: '아직 경험이 없어 잘 모르겠어요 (점수 산출에서 제외 · 입학 준비생·저학년 선택 가능)', desc: '표준시방서·법령·공문서 검토 업무를 아직 접해보지 않았다면 선택하세요. 3점(중간값)으로 계산하지 않고 해당 문항을 점수 산출에서 제외(응답 문항 가중평균 적용)합니다.' }
      ]
    },
    {
      step: 7,
      tag: '업무 적성 (4/4)',
      title: 'Q7. 현장에서 예상치 못한 돌발 변수(도면 오차, 기상 악화, 장비 고장)가 터졌을 때 즉각적인 임기응변으로 해결하는 편입니까?',
      subtitle: '불확실성 속 위기 대응력 vs 사전에 완벽히 계획된 프로세스 선호',
      options: [
        { val: 1, score: 1, icon: '😰', title: '돌발 상황 극도로 스트레스 (사전에 계획된 루틴 선호)', desc: '정해진 시간표와 가이드라인 안에서 안정적으로 일하기를 원함' },
        { val: 2, score: 2, icon: '⏳', title: '충분한 검토 시간과 매뉴얼이 주어지는 것을 선호', desc: '급하게 주먹구구로 결정하기보다 정확한 원인 파악 후 조치' },
        { val: 3, score: 3, icon: '🧭', title: '선배 및 상사와 의논하여 침착하게 절차대로 수습', desc: '원칙에 입각하여 조직 프로세스를 통해 리스크 완화' },
        { val: 4, score: 4, icon: '💡', title: '현장 상황을 빠르게 파악하고 순발력 있게 대안 제시', desc: '발 빠르게 하도급사와 협의해 현장 공백 없이 문제를 해결' },
        { val: 5, score: 5, icon: '🦸', title: '돌발 문제 해결 선호 (예상치 못한 현장 장애를 주도적으로 해결)', desc: '공기 지연이나 현장 돌발 변수를 다양한 주체와 협의하여 적극적으로 대안 모색' },
        { val: 0, score: null, isUnknown: true, icon: '🌱', title: '아직 경험이 없어 잘 모르겠어요 (점수 산출에서 제외 · 입학 준비생·저학년 선택 가능)', desc: '현장 돌발 상황이나 실무 대처 방식을 아직 가늠하기 어렵다면 선택하세요. 3점(중간값)으로 계산하지 않고 해당 문항을 점수 산출에서 제외(응답 문항 가중평균 적용)합니다.' }
      ]
    },

    // [영역 3: 가치관 & 소통]
    {
      step: 8,
      tag: '가치관 & 소통 (1/3)',
      title: 'Q8. 구조 해석 입력값의 적정성, 설계 허용오차(Tolerance), 도면 배근 상세의 일관성을 끝까지 검증하는 치밀함이 있습니까?',
      subtitle: '설계 무결성 및 허용오차 검증 vs 공정 일정 및 거시적 사업 흐름 조율',
      options: [
        { val: 1, score: 1, icon: '🌐', title: '세부 수치 검증보다 거시적 사업 일정과 흐름 추진 선호', desc: '세밀한 수치 해석보다 전체 사업의 공정 진행과 대외 협력에 더 강점' },
        { val: 2, score: 2, icon: '⚡', title: '정밀 검증보다는 신속한 의사결정과 마감 준수 우선', desc: '해석 모델의 세밀한 정밀화보다 일정에 맞춘 실행과 납품을 중시하는 편' },
        { val: 3, score: 3, icon: '🔎', title: '시방 기준 허용오차 범위 내에서 차분하게 품질 검수', desc: '설계기준과 시방서 허용 한계에 부합하는지 충실하고 성실하게 확인' },
        { val: 4, score: 4, icon: '🎯', title: '해석 가정의 불일치나 도면 간섭을 크로스체크하며 해결', desc: '계산서와 도면 사이의 불일치를 바로잡아 성과품 무결성을 높이는 데 보람' },
        { val: 5, score: 5, icon: '👑', title: '공학적 엄밀성 최우선 (허용오차 한계와 안전성 기준을 철저히 검증)', desc: '작은 해석 가정의 차이가 구조물 전체 안전성에 미치는 영향을 고려하여 엄격하게 크로스체크' },
        { val: 0, score: null, isUnknown: true, icon: '🌱', title: '아직 경험이 없어 잘 모르겠어요 (점수 산출에서 제외 · 입학 준비생·저학년 선택 가능)', desc: '구조해석 허용오차나 배근 상세 검수를 아직 경험해보지 않았다면 선택하세요. 3점(중간값)으로 계산하지 않고 해당 문항을 점수 산출에서 제외(응답 문항 가중평균 적용)합니다.' }
      ]
    },
    {
      step: 9,
      tag: '가치관 & 소통 (2/3)',
      title: 'Q9. 발주처 감독관, 감리단, 시공사, 외부 민원인 사이에서 이해관계가 부딪힐 때 중간에서 설득하고 조율할 수 있습니까?',
      subtitle: '다자간 갈등 중재력 및 비즈니스 커뮤니케이션 감각',
      options: [
        { val: 1, score: 1, icon: '🙉', title: '이해관계 갈등 상황에 극심한 스트레스 (기술만 보고 싶음)', desc: '사람들 사이의 감정싸움이나 민원에 휘말리는 것을 질색함' },
        { val: 2, score: 2, icon: '🙅', title: '악성 민원이나 격한 대립은 웬만하면 피하고 싶음', desc: '명확한 갑을 관계나 규정이 정해진 환경에서 일하기 희망' },
        { val: 3, score: 3, icon: '📋', title: '법과 원칙에 따라 객관적인 데이터와 공문으로만 소통', desc: '감정을 섞지 않고 팩트 기반의 보고서로 중간 입장 전달' },
        { val: 4, score: 4, icon: '🤝', title: '양측 입장을 경청하고 협상안을 만들어 원만히 합의 유도', desc: '상대의 숨은 니즈를 파악해 윈윈할 수 있는 절충점 도출' },
        { val: 5, score: 5, icon: '🎩', title: '갈등 상황 조율 선호 (복잡한 이해관계를 대안 제시로 해결)', desc: '이해관계자 간의 대립 상황에서 절충안과 대안을 제시하여 프로젝트를 원만히 추진' },
        { val: 0, score: null, isUnknown: true, icon: '🌱', title: '아직 경험이 없어 잘 모르겠어요 (점수 산출에서 제외 · 입학 준비생·저학년 선택 가능)', desc: '발주처·감리·시공사·민원인 간 실무 조율을 아직 경험해보지 않았다면 선택하세요. 3점(중간값)으로 계산하지 않고 해당 문항을 점수 산출에서 제외(응답 문항 가중평균 적용)합니다.' }
      ]
    },
    {
      step: 10,
      tag: '가치관 & 지향점 (3/3)',
      title: 'Q10. 10년 뒤 30대 중후반, 당신이 가장 중요하게 여기는 커리어 핵심 가치는?',
      subtitle: '직무 선택에서 타협할 수 없는 나만의 직업 가치관',
      options: [
        { val: 1, score: 1, icon: '🛡️', title: '법정 정년 기반 고용 안정성과 규칙적인 일상', desc: '제도적 고용 안정성과 예측 가능한 일정 속에서 삶의 균형 추구 (단, 기관별 비상근무·당직 가능)' },
        { val: 2, score: 2, icon: '📜', title: '기술사(PE) 등 대체 불가능한 전문 라이선스', desc: '조직에 종속되지 않고 평생 인정받는 국가최고기술자격을 갖춘 기술 전문성 지향' },
        { val: 3, score: 3, icon: '🏗️', title: '대형 프로젝트 총괄 및 실질적 자산 형성', desc: '현장을 직접 지휘하고 초기 빠른 종잣돈 마련과 조직 리더로 성장하는 성취 지향' },
        { val: 4, score: 4, icon: '💡', title: '신기술 융합(IT/BIM) 및 고부가가치 금융·개발', desc: '전통 시공을 넘어 스마트건설 테크나 대체투자 금융 등 혁신 분야 개척 지향' },
        { val: 5, score: 5, icon: '⚖️', title: '공공 인프라 품질 보장 및 현장 안전 총괄', desc: '객관적인 기준과 시방서로 품질을 검측하고 인명과 안전을 책임지는 공익 사명감 지향' }
      ]
    },

    // [영역 4: 준비 방식 & 끈기]
    {
      step: 11,
      tag: '준비 방식 (1/2)',
      title: 'Q11. 공기업 NCS나 공무원 시험처럼 1~2년간 독서실에서 혼자 엉덩이로 버티는 장기 수험 레이스를 감수할 수 있습니까?',
      subtitle: '장기 수험 내성 vs 속전속결 실무 투입 선호도',
      options: [
        { val: 1, score: 1, icon: '⚡', title: '수험 생활 비선호 (단기 취업 및 실무 즉시 투입 희망)', desc: '공부보다 회사에서 직접 부딪히며 돈 벌고 경험 쌓는 것을 선호' },
        { val: 2, score: 2, icon: '⏳', title: '장기 전업 수험 비선호 (취업과 실무 적응 병행 희망)', desc: '장기간 혼자 고립되어 공부하기보다 빠른 실무 투입이나 인턴·취업 병행 선호' },
        { val: 3, score: 3, icon: '🎯', title: '뚜렷한 목표가 있다면 1년 정도는 독하게 버틸 수 있음', desc: '기사 자격증 취득 후 단기 집중으로 공기업/공채 도전' },
        { val: 4, score: 4, icon: '📚', title: '정해진 과목을 반복 회독하고 문제 푸는 수험 준비에 강함', desc: '체계적인 시간표대로 혼자 꾸준히 점수를 올리는 데 익숙함' },
        { val: 5, score: 5, icon: '🏆', title: '계획적 장기 수험에 강점 (1~2년 이상 몰입 학습 가능)', desc: '독립된 자습 환경에서 기출 분석과 다회독 학습을 꾸준히 지속할 수 있음' }
      ]
    },
    {
      step: 12,
      tag: '준비 방식 (2/2)',
      title: 'Q12. 취업 후에도 3~5년 이상 퇴근 후나 주말에 자기계발을 지속하여 최고 권위 \'기술사(PE)\'를 딸 의향이 있습니까?',
      subtitle: '입사 후 평생 학습과 기술 최고봉을 향한 열정',
      options: [
        { val: 1, score: 1, icon: '🛌', title: '입사 후 추가 자격 수험보다는 실무 적응 및 휴식 집중 희망', desc: '퇴근 후에는 개인 여가와 재충전을 중시하며, 업무 시간 내 실무 역량 개발 선호' },
        { val: 2, score: 2, icon: '🥱', title: '회사 일 적응하기도 벅찬데 자격증 공부까지는 부담스러움', desc: '필수 업무 교육 외에 별도 기술사 수험은 고려하지 않음' },
        { val: 3, score: 3, icon: '📈', title: '승진이나 자격수당을 위해 필요하다면 도전해 볼 생각 있음', desc: '동기부여가 생기거나 회사 지원이 있으면 차분히 준비' },
        { val: 4, score: 4, icon: '📜', title: '내 이름 석 자의 평생 전문가가 되기 위해 기술사 취득은 필수', desc: '30대 기술사 취득을 목표로 실무 전문성과 처우 경쟁력을 확실히 입증 희망' },
        { val: 5, score: 5, icon: '👑', title: '기술사 취득을 확고한 목표로 설정 (정년 이후에도 기술 전문성을 인정받는 장인 지향)', desc: '토목구조·토질·시공 기술사를 거머쥐고 업계 최고 정점에 서겠음' }
      ]
    }
  ];

  // 8대 진로 아키타입 벤치마크 프로필 (6축: 현장, 기술, 안정, 소통, 보상, 이동)
  const CAREER_ARCHETYPES = [
    {
      id: 'con_site',
      name: '대형 종합건설사 [현장 공사·공정]',
      category: '시공사 (현장 중심)',
      tagline: '거대한 실물을 세우는 압도적 성취감과 초기 최고의 현금 보상',
      target: { field: 95, tech: 40, stability: 30, comm: 85, reward: 95, mobility: 95 },
      companies: '현대건설, 대우건설, GS건설, 삼성물산, DL이앤씨, 포스코이앤씨',
      strength: '다직종 현장 소통, 현장 적응력, 공정 일정 조율 관심',
      risk: '전국 현장 순환(2~3년 주기 숙소 생활) 및 아침 조기 출근/타설 야근 감내 필요',
      subRole: '현장 공사팀장, 공정관리 매니저, 협력업체 총괄 소장',
      avoidTrack: '장시간 실내 컴퓨터 수치해석 위주 정밀 구조설계 (현장 활동 선호 대비 정적인 환경)',
      matchReason: '야외 현장 활동 선호도가 높고, 다양한 작업자와의 소통 및 공정 관리 실무, 초기 경제적 보상을 중요시하는 성향과 부합합니다.',
      dealbreakerCheck: '아침 7시 TBM 조기 출근 및 콘크리트 타설 연장근무가 상시적이며, 2~3년 주기로 전국 공사 현장 숙소를 순환해야 하는 생활 여건을 반드시 감내해야 합니다.',
      preNextAction: '고교 물리(힘의 합성과 평형·운동법칙) 및 수학(삼각함수·기하·벡터) 기초 복습 + 지원 대학 토목공학과 교육과정(시공학·측량학·구조역학 이수체계도) 비교',
      prePlan90: [
        '고교 물리Ⅰ·Ⅱ(힘의 평형 ΣF=0, 돌림힘 ΣM=0) 및 수학(삼각비·벡터 분해) 핵심 개념 복습',
        '지원 희망 대학 홈페이지에서 토목공학과 vs 건축공학과 1~4학년 교육과정(커리큘럼) 비교',
        '생활 속 토목공학 입문 가이드에서 교량·터널 시공 5단계 라이프사이클 살펴보기'
      ],
      nextAction: '1~2학년: 정역학·재료역학 기초 FBD 및 측량학 실습 이수 / 3~4학년: 토목기사+건설안전기사 쌍기사 취득 및 현장실습 경험기술서 정리',
      plan90: [
        '토목기사 필기 + 건설안전기사 쌍기사 가산점 요건 완성',
        '스피킹 어학(오픽 IM2~IH / 토스 130+) 1개월 단기 확보',
        '현장실습 및 팀 프로젝트 협업·갈등조정 STAR 면접 에피소드 3개 정리'
      ],
      anchor: '#paths'
    },
    {
      id: 'con_office',
      name: '대형 종합건설사 [본사/현장 공무·견적]',
      category: '시공사 (공무/기획)',
      tagline: '현장의 돈과 계약을 쥐는 살림꾼이자 본사 사업기획의 브레인',
      target: { field: 50, tech: 75, stability: 45, comm: 80, reward: 85, mobility: 50 },
      companies: '현대건설 공무팀, 대우건설 견적부, 대형건설사 사업관리팀',
      strength: '원가·계약 분석력, 공문서 기획력, 현장과 본사를 잇는 조율력',
      risk: '기성 청구 및 설계변경 시즌 집중 야근, 발주처 계약 분쟁 대응 스트레스',
      subRole: '본사 견적·입찰팀, 현장 공무과장, 계약·원가관리 PM',
      avoidTrack: '연구실 고립 연구 또는 단순 반복 루틴 사무 직무 (역동적 현장감 부족)',
      matchReason: '현장 실무 감각과 함께 도면 독해, 적산·물량 산출 및 발주처 계약·공문서 행정을 조율하는 논리적 분석 성향과 일치합니다.',
      dealbreakerCheck: '기성 청구 및 설계변경, 입찰 견적 마감 시즌에 집중 야근이 발생하며, 발주처-협력업체 사이의 공사비·공기 클레임 협상 피로도를 감안해야 합니다.',
      preNextAction: '고교 수학(미적분·수열·도형 면적과 부피 적분) 및 물리 기초 복습 + 지원 대학 토목공학과 교육과정(건설관리·공학경제·설계 과목) 비교',
      prePlan90: [
        '고교 수학(정적분을 활용한 단면적·부피 계산 및 함수 그래프 해석) 및 물리 기초 복습',
        '지원 희망 대학 토목공학과 교육과정(이수체계도)에서 건설시공·공정관리 과목 편성 비교',
        '교량 CPM 공정표 과제 가이드를 통해 대형 공사의 일정 계획 원리를 미리 이해해 두면'
      ],
      nextAction: '1~2학년: CAD 도면 독해 및 엑셀 적산 기초 익히기 / 3~4학년: 토목기사 취득, 국토부 표준시방서 및 공사계약일반조건 핵심 조항 스터디',
      plan90: [
        '토목기사 취득 + CAD 적산 및 내역서(Excel) 실무 감각 익히기',
        '국토부 표준시방서 및 공사계약 일반조건 핵심 조항 스터디',
        '설계변경 및 클레임 협상 사례를 분석해 기술면접 대비'
      ],
      anchor: '#paths'
    },
    {
      id: 'cm',
      name: '건설사업관리 (감리 · CM 엔지니어)',
      category: '감리 · CM',
      tagline: '발주처의 눈과 귀가 되어 품질과 안전을 독립적으로 검증하는 감독관',
      target: { field: 70, tech: 65, stability: 65, comm: 85, reward: 60, mobility: 70 },
      companies: '도화/유신/건화 CM본부, 한미글로벌, 희림CM, 건원엔지니어링',
      strength: '객관적 품질 검증력, 법령·시방서 해석력, 중립적 갈등 중재력',
      risk: '시공사-발주처 사이의 끼임 스트레스, 현장 이동성 존재',
      subRole: '토목 감리원, 건설사업관리 단장(PQ 기술인), 품질·안전 검측관',
      avoidTrack: '이론 수치해석 모델링 및 코딩 중심 직무 (현장 시공 실물 체감 선호 대비 괴리)',
      matchReason: '현장 시공 과정을 객관적으로 검측하고, 시방서와 법령 기준에 맞춰 품질과 안전을 독립적으로 검증하는 감독관 적성과 일치합니다.',
      dealbreakerCheck: '발주처와 시공사 사이의 중립적 갈등 중재 피로도가 높으며, 프로젝트 준공에 따른 전국 단위 현장 이동성을 확인해야 합니다.',
      preNextAction: '고교 물리(역학적 평형·물질의 탄성과 강도) 및 수학 기초 복습 + 지원 대학 토목공학과 교육과정(건설재료·구조·시공 트랙) 비교',
      prePlan90: [
        '고교 물리(외력과 변형, 힘의 평형) 및 수학(단위 환산·유효숫자·기하) 핵심 단원 복습',
        '지원 희망 대학별 토목공학과 교육과정(실험·실습 및 캡스톤디자인 과목) 비교',
        '생활 속 토목 입문에서 설계자·시공자·감리자의 역할 차이 이해하기'
      ],
      nextAction: '1~2학년: 콘크리트 품질시험(슬럼프, 압축강도) 실무 원리 이해 / 3~4학년: 토목기사+건설재료시험기사 취득 및 KOCEA 건설기술인 등급(PQ) 기준 점검',
      plan90: [
        '토목기사 + 건설재료시험기사(건재기) 취득으로 품질 검측 우위 확보',
        '건설기술인협회 PQ 점수 체계 및 등급 산정 기준 확인',
        '시방서 시공오차 기준 및 품질시험(슬럼프, 압축강도) 실무 정리'
      ],
      anchor: '#paths'
    },
    {
      id: 'eng_struct',
      name: '엔지니어링 설계사 (본사 설계·해석 직무)',
      category: '설계사 (기술장인형)',
      tagline: '본사·설계실 중심 내근 근무! 전문 수치해석 역량과 기술사(PE) 성장 경로',
      target: { field: 20, tech: 95, stability: 60, comm: 45, reward: 70, mobility: 25 },
      companies: '도화엔지니어링 구조부, 유신 교량부, 삼안, 다산컨설턴트, 건화 지반부',
      strength: '수치해석 모델링, 역학적 원리 증명, 오차 없는 완벽주의 디테일',
      risk: '과업 납품 마감 직전 집중 야근, 초반 2~3년 방대한 기술 학습량',
      subRole: '교량 구조해석 엔지니어, 지반 수치해석 전문가, 기술사 자문위원',
      avoidTrack: '전국 순환 및 야외 현장 노무 지휘 위주 시공 직무 (오피스 상주 및 안정적 거주 선호 대비 부담)',
      matchReason: '본사·설계실 상주 내근 비중이 높으나(단, 현장 실사·시추 입회·기술지원 출장 수반 가능), 유한요소해석(FEM) 수치 모델링과 역학적 원리 증명, 오차 없는 공학적 엄밀성을 중시하는 기술 성향과 일치합니다.',
      dealbreakerCheck: '실시설계 성과품 납품 마감 직전의 집중 야근이 빈번하며, 현장 시추 지반조사 및 구조물 정밀안전진단 외관조사 출장 업무를 병행해야 합니다.',
      preNextAction: '고교 수학(미적분·삼각함수·벡터·행렬 기초) 및 물리(힘과 모멘트 평형) 집중 복습 + 지원 대학 토목공학과 교육과정(구조역학·토질역학) 비교',
      prePlan90: [
        '고교 수학(미분 도함수·정적분·공간벡터) 및 물리(힘의 분해와 돌림힘 평형) 집중 복습',
        '지원 희망 대학 토목공학과 교육과정(이수체계도)에서 2~3학년 구조·지반 역학 커리큘럼 비교',
        '학과 선택 가이드에서 토목구조 vs 건축구조의 대상 구조물 차이 살펴보기'
      ],
      nextAction: '1~2학년: 재료역학·구조역학 손계산 및 단위 검산 노트 작성 / 3~4학년: MIDAS Civil 튜토리얼 1편 마스터 및 캡스톤 계산서 포트폴리오 PDF 제작',
      plan90: [
        '토목기사 취득 및 4대 역학(구조/재료/토질) B+ 이상 학점 및 개념 정립',
        'MIDAS Civil 또는 GTS NX 프로그램 튜토리얼 1편 마스터',
        '졸업설계/캡스톤 구조계산서 및 도면 포트폴리오 PDF 제작'
      ],
      anchor: '#explorer'
    },
    {
      id: 'eng_road',
      name: '엔지니어링 설계사 [도로부 · 수자원부 사업PM]',
      category: '설계사 (사업PM형)',
      tagline: '설계사 내 수주 1등 핵심 라인! 전체 인프라를 지휘하는 총괄 PM',
      target: { field: 40, tech: 75, stability: 65, comm: 80, reward: 65, mobility: 35 },
      companies: '도화 도로부/상하수도부, 유신 도로부, 한국종합기술, 동명기술공단',
      strength: '거시적 선형 조율력, 발주처 네트워크, 유관 부서 통합 PM 역량',
      risk: '타 부서 성과품 취합에 따른 납품 마감 야근, 지자체 인허가 협의 피로',
      subRole: '도로 노선계획 PM, 상하수도 관망 설계관, 지자체 인허가 총괄',
      avoidTrack: '전국 단위 잦은 현장 이동 및 격오지 숙소 상주 환경 (본사·도심 정착 선호 대비 부담)',
      matchReason: '거시적인 인프라 노선 선형을 계획하고, 지자체 인허가 및 유관 설계 부서 성과품을 총괄 조율하는 종합 PM 적성과 일치합니다.',
      dealbreakerCheck: '타 전문 부서 성과품 취합에 따른 납품 마감 야근과 지자체·주민 공청회 민원 협의 스트레스가 발생할 수 있습니다.',
      preNextAction: '고교 수학(이차곡선·미적분 곡률·기하) 및 물리(원운동 구심력·유체 에너지 보존) 복습 + 지원 대학 교육과정(교통·수자원·도시 인프라) 비교',
      prePlan90: [
        '고교 수학(곡선의 접선·기울기·기하) 및 물리(원운동 원심력·유체의 압력과 연속방정식) 복습',
        '지원 희망 대학별 토목공학과·도시공학과·환경공학과 교육과정 차이 비교',
        '8대 설계 부서 탐색기에서 도로·철도·수자원·상하수도 부서가 하는 일 살펴보기'
      ],
      nextAction: '1~2학년: 도로공학 및 수리학 이수 / 3~4학년: Civil 3D/AutoCAD 선형 설계 실습 및 최신 국가기간교통망 기본계획 리서치',
      plan90: [
        '토목기사 취득 + AutoCAD / Civil 3D 기본기 완성',
        '관심 부서(도로, 상하수도, 수자원) 최근 국가 인프라 기본계획 리서치',
        '부서별 수주 규모와 채용 수요를 고려한 전략적 지원 포지셔닝 수립'
      ],
      anchor: '#explorer'
    },
    {
      id: 'public',
      name: '주요 SOC 공기업 & 국토교통부 토목직 공무원',
      category: '공공기관 / 공무원',
      tagline: '원칙과 규정 중심의 공공성! 국가 인프라 사업의 최종 발주처',
      target: { field: 35, tech: 50, stability: 98, comm: 75, reward: 40, mobility: 45 },
      companies: '한국도로공사, 한국수자원공사(K-water), LH, 국가철도공단(KR), 국토부/지자체',
      strength: '원칙과 규정 준수, 공공성 사명감, 안정적인 장기 수험 인내심',
      risk: '시공사 대비 낮은 초기 급여, 순환근무 및 악성 민원/감사 대응 스트레스',
      subRole: '공사감독관, 국가 인프라 사업기획관, 인허가 행정관',
      avoidTrack: '실적 연동 성과급 중심의 고위험 민간 영업 및 PF 금융 (공공성 및 직무 안정성 선호 대비 부담)',
      matchReason: '정년 60세 고용 안정성과 공공 인프라 발주 사명감을 중시하며, 규정과 법령에 근거한 행정 집행에 최적화된 성향과 일치합니다.',
      dealbreakerCheck: '한국도로공사, LH, K-water, 철도공단 등 메이저 SOC 공기업은 2~3년 주기 전국 지사 순환근무가 원칙입니다. (※ 전국 순환이 불가할 경우 지자체 관내에서 평생 정주하는 토목직 지방직 공무원이나 지역 공기업 우선 검토). 또한 비상근무(풍수해/제설) 및 감사 시즌 초과근무가 발생합니다.',
      preNextAction: '고교 수학(미적분·확률과 통계) 및 물리(역학·유체 기초) 복습 + 지원 대학 토목공학과 4대 역학 교육과정 및 공공 인프라 진로 비교',
      prePlan90: [
        '고교 수학(미적분·함수) 및 물리(힘과 운동·역학적 에너지) 기초 개념 탄탄히 복습',
        '지원 희망 대학 토목공학과 교육과정(응용역학·수리학·토질역학·측량학 등 핵심 전공) 확인 및 비교',
        '4대 진로 비교표에서 SOC 공기업(도공·LH·K-water)과 토목직 공무원의 역할 차이 탐색'
      ],
      nextAction: '1~2학년: 한국사(1~2급) 및 토익 800+ 선행 완성 / 3~4학년: 토목 전공 6과목 기출 3회독 및 NCS 직업기초능력 모의고사 집중',
      plan90: [
        '토목기사 (주요 공기업 가점 3~5점, 기관별 상이) + 한국사 1급 + 컴활 1급 등 (기관별 가점 기준 상이, 주요 SOC 서류 만점 전략)',
        '응용역학·토질역학·수리수문학 전공 필기 기출문제집 3회독',
        'NCS 직업기초능력 모의고사 주 2회 풀이 및 오답노트 정리'
      ],
      anchor: '#paths'
    },
    {
      id: 'pivot_pf_it',
      name: '부동산 개발(PF) & ConTech 스마트건설 IT',
      category: '진로 전환 · 공학 융합 트랙',
      tagline: '도면을 읽는 공학 감각에 자본과 디지털 역량을 장착한 고부가가치 융합 인재',
      target: { field: 25, tech: 75, stability: 40, comm: 85, reward: 90, mobility: 30 },
      companies: '마이다스IT, 엔젤스윙, 증권사 부동산PF본부, 자산운용사 인프라펀드, 신탁사',
      strength: '공학과 비즈니스를 잇는 번역력, 금융/IT 트렌드 흡수력, 높은 야망',
      risk: '부동산 경기 변동성, 스타트업/금융권의 치열한 성과 압박',
      subRole: 'ConTech 프로덕트 매니저(PM), 부동산PF 심사역, 디벨로퍼 기획자',
      avoidTrack: '수직적 의사결정 및 현장 중심의 전통적 조직 문화 (유연하고 독립적인 업무 선호 대비 부담)',
      matchReason: '전통 시공을 넘어 융합 트랙을 지향합니다. [트랙 A: 부동산 개발·PF 금융]은 사업성 분석·인프라 펀드 중심이며, [트랙 B: ConTech IT]는 BIM/디지털트윈·Python 프로그래밍 중심입니다.',
      dealbreakerCheck: '부동산 경기 침체기 채용 변동성이 크며, 스타트업 및 금융권의 철저한 성과주의 압박과 비전공(금융/코딩) 역량을 독자적으로 개척해야 합니다.',
      preNextAction: '고교 수학(공간도형·벡터·미적분·확률과 통계) 및 물리 기초 복습 + 지원 대학 토목공학과 스마트건설·BIM·복수전공 교육과정 비교',
      prePlan90: [
        '고교 수학(공간좌표·벡터·미적분·통계) 및 물리(역학 기본 원리) 기초 복습',
        '지원 희망 대학 토목공학과 교육과정에서 스마트건설·BIM·AI 융합 과목 개설 현황 비교',
        '생활 속 토목공학 입문에서 드론·3D BIM·디지털 트윈이 건설 현장을 바꾸는 사례 탐색'
      ],
      nextAction: '1~2학년: Python 데이터 분석 또는 기초 재무·회계 수강 / 3~4학년: 투자자산운용사(금융) 취득 또는 Revit 3D BIM 포트폴리오 및 스마트건설 공모전 참가',
      plan90: [
        '투자자산운용사(금융) 취득 또는 Python/Revit 3D BIM(IT) 포트폴리오 구축',
        'DART 전자공시 대형 개발사업 및 인프라 민자사업(BTO) 보고서 분석',
        '스마트건설 챌린지 공모전 참가 또는 프롭테크 인턴십 지원'
      ],
      anchor: '#pivoting-guide'
    },
    {
      id: 'safety_esg',
      name: '대기업 건설안전 & 중대재해 ESG 컨설팅',
      category: '안전 · ESG 전문직',
      tagline: '공학 백그라운드를 접목한 인접 전문 분야! 법정 안전관리 전문성과 대형 건설사 수준 처우',
      target: { field: 65, tech: 40, stability: 75, comm: 85, reward: 80, mobility: 55 },
      companies: '대형 종합건설사 안전보건실, 한국산업안전보건공단, 회계법인 ESG본부',
      strength: '법규 매뉴얼 준수, 꼼꼼한 위험성평가, 인명 안전을 지키는 사명감',
      risk: '중대재해 발생 시 법적 책임에 대한 중압감, 현장 안전 통제 마찰',
      subRole: '대기업 안전기획관, 중대재해 대응 감사관, ESG 환경안전 컨설턴트',
      avoidTrack: '복잡한 수치해석 알고리즘 개발 및 구조 계산서 검토 (수학적 수식 계산 선호 대비 괴리)',
      matchReason: '수치해석 계산 부담을 완화하고, 산업안전보건법 및 위험성평가 제도를 바탕으로 인명 안전과 근로자 생명을 지키는 안전 전문직 성향과 일치합니다.',
      dealbreakerCheck: '중대재해처벌법 시행에 따라 중대사고 발생 시 안전관리자로서의 법적·심리적 책임 중압감이 매우 크며, 현장 안전 통제 시 기능공과의 마찰 조율이 필요합니다.',
      preNextAction: '고교 물리(힘의 평형·구조물 안전 원리) 및 수학 기초 복습 + 지원 대학 토목공학과·안전공학과 교육과정 및 진출 분야 비교',
      prePlan90: [
        '고교 물리(힘의 평형·충격량·구조물이 하중을 견디는 원리) 및 기초 수학 복습',
        '지원 희망 대학의 토목공학과·건설환경공학과 교육과정(이수체계도) 및 안전 관련 교과목 비교',
        '생활 속 토목 입문에서 교량·지하시설물 안전진단과 싱크홀 예방 원리 살펴보기'
      ],
      nextAction: '1~2학년: 산업안전보건법 체계 개요 파악 / 3~4학년: 건설안전기사 또는 산업안전기사 취득 및 KOSHA-MS 위험성평가 5단계 실무 프로세스 분석',
      plan90: [
        '건설안전기사 또는 산업안전기사 1순위 취득 (법정 안전관리자 선임 핵심 자격)',
        '산업안전보건법 및 중대재해처벌법 핵심 판례 분석',
        'KOSHA-MS 사업장 위험성평가 실무 프로세스 이해'
      ],
      anchor: '#pivoting-guide'
    }
  ];

  let currentQuizStep = 1;
  const userQuizAnswers = {};
  window.currentQuizAudience = 'univ';

  window.setQuizAudience = function(stage) {
    const normalized = (stage === 'pre') ? 'pre' : 'univ';
    window.currentQuizAudience = normalized;
    try {
      safeStorage.setItem('civil_quiz_audience', normalized);
    } catch(e) {}
    const btnPre = document.getElementById('quiz-aud-btn-pre');
    const btnUniv = document.getElementById('quiz-aud-btn-univ');
    if (btnPre && btnUniv) {
      btnPre.setAttribute('aria-pressed', normalized === 'pre' ? 'true' : 'false');
      btnUniv.setAttribute('aria-pressed', normalized === 'univ' ? 'true' : 'false');
      if (normalized === 'pre') {
        btnPre.className = 'px-2.5 py-1 rounded-lg text-[11.5px] font-bold border transition cursor-pointer bg-teal-600 text-white border-teal-600 shadow-2xs';
        btnUniv.className = 'px-2.5 py-1 rounded-lg text-[11.5px] font-bold border transition cursor-pointer bg-white text-ink-600 border-ink-200 hover:bg-brand-50';
      } else {
        btnPre.className = 'px-2.5 py-1 rounded-lg text-[11.5px] font-bold border transition cursor-pointer bg-white text-ink-600 border-ink-200 hover:bg-teal-50';
        btnUniv.className = 'px-2.5 py-1 rounded-lg text-[11.5px] font-bold border transition cursor-pointer bg-brand-600 text-white border-brand-600 shadow-2xs';
      }
    }
    const resBox = document.getElementById('quiz-result');
    if (resBox && !resBox.classList.contains('hidden')) {
      calculateQuizResult();
    }
  };

  window.openQuizModal = function() {
    window._lastActiveQuizElement = document.activeElement;
    document.getElementById('quiz-modal').classList.remove('hidden');
    document.body.style.overflow = 'hidden';
    if (typeof window.pushActiveModal === 'function') {
      window.pushActiveModal('quiz-modal', window.closeQuizModal);
    }
    const _qClose = document.getElementById('quiz-modal').querySelector('button');
    if (_qClose) setTimeout(() => _qClose.focus(), 50);

    // 저장된 답변 이어하기 또는 이전 결과 보기 검사 (저장된 신분·버튼 상태 함께 복구)
    try {
      const savedAud = safeStorage.getItem('civil_quiz_audience');
      if (savedAud === 'pre' || savedAud === 'univ') {
        if (typeof window.setQuizAudience === 'function') {
          window.setQuizAudience(savedAud);
        } else {
          window.currentQuizAudience = savedAud;
        }
      }
      const saved = safeStorage.getItem('civil_quiz_answers');
      const savedStep = safeStorage.getItem('civil_quiz_step');
      const isCompleted = safeStorage.getItem('civil_quiz_completed') === 'true';

      if (saved) {
        const parsed = JSON.parse(saved);
        if (parsed && typeof parsed === 'object' && Object.keys(parsed).length > 0) {
          Object.assign(userQuizAnswers, parsed);
          // 이미 12문항을 모두 완료한 경우 직전 결과 화면 복원
          if (isCompleted && Object.keys(userQuizAnswers).length >= 12) {
            calculateQuizResult();
            return;
          }
          const step = Math.min(12, Math.max(1, parseInt(savedStep || '1', 10)));
          renderQuizStep(step);
          return;
        }
      }
    } catch(e) {}
    resetQuiz();
  };

  // 키보드 접근성 단축키 (숫자키 1~5 및 ESC)
  document.addEventListener('keydown', function(e) {
    const modal = document.getElementById('quiz-modal');
    if (!modal || modal.classList.contains('hidden')) return;

    // 포커스가 input/textarea/select에 있거나 다른 모달이 활성화된 경우 키 입력 차단
    const activeTag = document.activeElement ? document.activeElement.tagName : '';
    if (['INPUT', 'TEXTAREA', 'SELECT'].includes(activeTag)) return;

    const searchModal = document.getElementById('global-search-modal');
    if (searchModal && !searchModal.classList.contains('hidden')) return;

    // ESC handling is delegated to window.popActiveModal()

    // 결과 화면 표시 중일 때는 숫자키에 의한 답변 변경 차단 (질문 화면에서만 작동)
    const quizContent = document.getElementById('quiz-content');
    if (!quizContent || quizContent.classList.contains('hidden')) return;

    if (['0', '1', '2', '3', '4', '5'].includes(e.key)) {
      const val = parseInt(e.key, 10);
      const qData = QUIZ_QUESTIONS[currentQuizStep - 1];
      if (qData && qData.options.some(o => o.val === val)) {
        selectQuizOption(currentQuizStep, val);
      }
    }
  });

  window.closeQuizModal = function() {
    document.getElementById('quiz-modal').classList.add('hidden');
    if (typeof window.removeActiveModal === 'function') {
      window.removeActiveModal('quiz-modal');
    }
    if (!window._activeModalStack || window._activeModalStack.length === 0) {
      document.body.style.overflow = '';
    }
    if (window._lastActiveQuizElement && typeof window._lastActiveQuizElement.focus === 'function') {
      window._lastActiveQuizElement.focus();
      window._lastActiveQuizElement = null;
    }
  };

  window.resetQuiz = function() {
    safeStorage.removeItem('civil_quiz_completed');
    safeStorage.removeItem('civil_quiz_answers');
    safeStorage.removeItem('civil_quiz_step');
    safeStorage.removeItem('civil_quiz_audience');
    window.currentQuizAudience = 'univ';
    const btnPre = document.getElementById('quiz-aud-btn-pre');
    const btnUniv = document.getElementById('quiz-aud-btn-univ');
    if (btnPre && btnUniv) {
      btnPre.setAttribute('aria-pressed', 'false');
      btnUniv.setAttribute('aria-pressed', 'true');
      btnPre.className = 'px-2.5 py-1 rounded-lg text-[11.5px] font-bold border transition cursor-pointer bg-white text-ink-600 border-ink-200 hover:bg-teal-50';
      btnUniv.className = 'px-2.5 py-1 rounded-lg text-[11.5px] font-bold border transition cursor-pointer bg-brand-600 text-white border-brand-600 shadow-2xs';
    }
    currentQuizStep = 1;
    for (let key in userQuizAnswers) delete userQuizAnswers[key];
    document.getElementById('quiz-content').classList.remove('hidden');
    document.getElementById('quiz-result').classList.add('hidden');
    renderQuizStep(1);
  };

  function renderQuizStep(stepNum) {
    currentQuizStep = stepNum;
    const qData = QUIZ_QUESTIONS[stepNum - 1];
    if (!qData) return;

    // 프로그레스 바 & 헤더 갱신
    document.getElementById('quiz-step-tag').innerText = qData.tag;
    document.getElementById('quiz-step-num').innerText = stepNum;
    document.getElementById('quiz-progress-fill').style.width = Math.round((stepNum / 12) * 100) + '%';

    document.getElementById('quiz-step-title').innerText = qData.title;
    document.getElementById('quiz-step-subtitle').innerText = qData.subtitle;

    // 이전 버튼 제어
    const prevBtn = document.getElementById('quiz-prev-btn');
    if (stepNum > 1) {
      prevBtn.classList.remove('hidden');
    } else {
      prevBtn.classList.add('hidden');
    }

    // 다음 버튼 텍스트
    const nextBtn = document.getElementById('quiz-next-btn');
    if (stepNum === 12) {
      nextBtn.innerHTML = '<span>추천 결과 보기</span><i class="fa-solid fa-wand-magic-sparkles text-xs"></i>';
      nextBtn.className = 'w-full sm:w-auto px-6 py-3 bg-brand-600 hover:bg-brand-700 text-white font-black rounded-xl text-xs sm:text-sm transition-all shadow-lift flex items-center justify-center gap-2';
    } else {
      nextBtn.innerHTML = '<span>다음 질문</span><i class="fa-solid fa-chevron-right text-xs"></i>';
      nextBtn.className = 'w-full sm:w-auto px-6 py-3 bg-brand-500 hover:bg-brand-600 text-white font-bold rounded-xl text-xs sm:text-sm transition-all shadow-soft flex items-center justify-center gap-2';
    }

    // 옵션 렌더링 (5점 척도 카드형)
    const container = document.getElementById('quiz-options-container');
    const savedVal = userQuizAnswers['q' + stepNum];

    container.innerHTML = qData.options.map((opt) => {
      const isSelected = savedVal === opt.val;
      return `
        <div onclick="selectQuizOption(${stepNum}, ${opt.val})"
             onkeydown="if(event.key==='Enter'||event.key===' '){selectQuizOption(${stepNum}, ${opt.val}); event.preventDefault();}"
             tabindex="0"
             role="button"
             aria-pressed="${isSelected}"
             id="opt-card-${opt.val}"
             class="quiz-opt-card cursor-pointer rounded-xl sm:rounded-2xl border p-3 sm:p-3.5 transition-all duration-200 flex items-start gap-3 focus:outline-none focus:ring-2 focus:ring-brand-500 ${isSelected ? 'border-brand-500 bg-brand-50/70 ring-2 ring-brand-500/20 shadow-soft scale-[1.01]' : 'border-ink-100 bg-white hover:border-brand-300 hover:bg-ink-50/50'}">
          <span class="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-white text-lg shadow-ring">${opt.icon}</span>
          <div class="min-w-0 flex-1">
            <div class="flex items-center justify-between gap-2">
              <p class="text-[15px] sm:text-base font-bold text-ink-900 ${isSelected ? 'text-brand-700' : ''}">${opt.title}</p>
              <span class="text-xs font-bold px-2 py-0.5 rounded ${isSelected ? 'bg-brand-500 text-white' : (opt.val === 0 ? 'bg-emerald-100 text-emerald-800' : 'bg-ink-100 text-ink-700')}">${opt.val === 0 ? '점수 제외·보류' : (stepNum === 10 ? '선택 ' + opt.val : opt.val + '점')}</span>
            </div>
            <p class="mt-1.5 text-sm sm:text-[14px] leading-relaxed text-ink-700">${opt.desc}</p>
          </div>
          <div class="h-5 w-5 rounded-full border flex items-center justify-center mt-1 shrink-0 ${isSelected ? 'border-brand-500 bg-brand-500 text-white' : 'border-ink-200 bg-white'}">
            ${isSelected ? '<i class="fa-solid fa-check text-[10px]"></i>' : ''}
          </div>
        </div>
      `;
    }).join('');
  }

  window.selectQuizOption = function(stepNum, val) {
    userQuizAnswers['q' + stepNum] = val;
    safeStorage.setItem('civil_quiz_answers', JSON.stringify(userQuizAnswers));
    safeStorage.setItem('civil_quiz_step', stepNum);
    renderQuizStep(stepNum);

    // 부드러운 자동 다음 질문 전환 (마지막 문항 제외)
    const autoAdvance = document.getElementById('quiz-auto-advance');
    const shouldAuto = autoAdvance ? autoAdvance.checked : false;

    if (shouldAuto && stepNum < 12) {
      setTimeout(() => {
        if (currentQuizStep === stepNum) {
          renderQuizStep(stepNum + 1);
        }
      }, 250);
    }
  };

  window.prevQuizStep = function() {
    if (currentQuizStep > 1) {
      renderQuizStep(currentQuizStep - 1);
    }
  };

  window.nextQuizStep = function() {
    const currentVal = userQuizAnswers['q' + currentQuizStep];
    if (currentVal === undefined || currentVal === null) {
      alert('답변을 한 가지 선택해 주세요!');
      return;
    }

    if (currentQuizStep < 12) {
      renderQuizStep(currentQuizStep + 1);
    } else {
      calculateQuizResult();
    }
  };

  // 6축 계산 및 진로 TOP 3 매칭 알고리즘 (v10.0 입학 준비생 미경험 문항 점수 산출 제외 & Dealbreaker 반영 모델)
  window.calculateQuizResult = function() {
    const rawAns = {};
    const a = {};
    let unknownCount = 0;
    for (let i = 1; i <= 12; i++) {
      const ans = userQuizAnswers['q' + i];
      rawAns[i] = ans;
      if (ans === 0) {
        unknownCount++;
        a[i] = null; // '잘 모르겠어요'(0)는 3점(중간값)으로 치환하지 않고 점수 산출에서 제외
      } else {
        a[i] = (ans !== undefined && ans !== null) ? ans : 3;
      }
    }
    const isKnown = (qIdx) => (rawAns[qIdx] !== undefined && rawAns[qIdx] !== null && rawAns[qIdx] !== 0);

    // 정방향(0~4) 및 역코딩(0~4) 표준화 ('잘 모르겠어요' 제외 문항은 null 유지)
    const v = {};
    const r = {};
    for (let i = 1; i <= 12; i++) {
      if (a[i] === null) {
        v[i] = null;
        r[i] = null;
      } else {
        v[i] = a[i] - 1;       // 1->0, 5->4
        r[i] = 5 - a[i];       // 1->4, 5->0 (표준 역코딩)
      }
    }

    // Q10(가치관 지향점) 정규화 반영
    const q10 = a[10] || 3;
    const q10Weights = {
      mobility: q10 === 3 ? 10 : (q10 === 1 ? -10 : 0),
      reward: (q10 === 3 || q10 === 4) ? 10 : (q10 === 1 ? -10 : 0),
      stability: q10 === 1 ? 15 : (q10 === 2 ? 10 : (q10 === 5 ? 10 : -10)),
      tech: q10 === 2 ? 15 : (q10 === 4 ? 10 : 0),
      field: (q10 === 3 || q10 === 5) ? 10 : (q10 === 2 ? -10 : 0),
      comm: (q10 === 1 || q10 === 5) ? 10 : (q10 === 3 ? 5 : 0)
    };

    // 1. 6대 성향 축 점수 산출 ('잘 모르겠어요' 문항은 축 가중평균 분모·분자에서 완전 제외)
    function calcWeightedAxis(items, q10Delta) {
      const active = items.filter(it => isKnown(it.q) && (it.mode === 'r' ? r[it.q] : v[it.q]) !== null);
      if (active.length === 0) {
        return { score: null, excluded: true };
      }
      const weightSum = active.reduce((sum, it) => sum + it.w, 0);
      const weightedV = active.reduce((sum, it) => {
        const val = it.mode === 'r' ? r[it.q] : v[it.q];
        return sum + val * (it.w / weightSum);
      }, 0);
      const raw = weightedV * 25 + q10Delta;
      return {
        score: Math.min(100, Math.max(0, Math.round(raw))),
        excluded: false
      };
    }

    const mobilityCalc = calcWeightedAxis([{ q: 1, w: 1.0, mode: 'v' }], q10Weights.mobility);
    const rewardCalc = calcWeightedAxis([{ q: 3, w: 0.65, mode: 'v' }, { q: 2, w: 0.35, mode: 'v' }], q10Weights.reward);
    const stabilityCalc = calcWeightedAxis([{ q: 3, w: 0.60, mode: 'r' }, { q: 2, w: 0.40, mode: 'r' }], q10Weights.stability);
    const techCalc = calcWeightedAxis([{ q: 4, w: 0.40, mode: 'v' }, { q: 8, w: 0.35, mode: 'v' }, { q: 12, w: 0.25, mode: 'v' }], q10Weights.tech);
    const fieldCalc = calcWeightedAxis([{ q: 5, w: 0.45, mode: 'v' }, { q: 7, w: 0.35, mode: 'v' }, { q: 1, w: 0.20, mode: 'v' }], q10Weights.field);
    const commCalc = calcWeightedAxis([{ q: 5, w: 0.25, mode: 'v' }, { q: 6, w: 0.40, mode: 'v' }, { q: 9, w: 0.35, mode: 'v' }], q10Weights.comm);

    const axes = {
      mobility: mobilityCalc.score,
      reward: rewardCalc.score,
      stability: stabilityCalc.score,
      tech: techCalc.score,
      field: fieldCalc.score,
      comm: commCalc.score
    };
    window._lastQuizAxes = axes;

    const baseAxisWeights = {
      field: 1.2,
      tech: 1.2,
      stability: 1.0,
      comm: 1.0,
      reward: 1.1,
      mobility: 1.1
    };
    const totalBaseWeight = 6.6;
    const activeAxisKeys = Object.keys(baseAxisWeights).filter(k => axes[k] !== null);
    const activeWeightSum = activeAxisKeys.reduce((s, k) => s + baseAxisWeights[k], 0) || totalBaseWeight;
    const weightScale = totalBaseWeight / activeWeightSum;

    // Dealbreaker 조건 플래그
    const isRelocationDealbreaker = (a[1] === 1); // 전국 순환 불가 (수도권/연고지 필수)
    const isOvertimeDealbreaker = (a[2] === 1);   // 야근 지양 (정시 퇴근 선호)

    // 2. 8대 진로 아키타입과 유클리드 거리 매칭 및 성향 일치도 점수 환산 (전체 보류된 축은 거리 계산에서 제외 후 가중치 정규화)
    const scoredCareers = CAREER_ARCHETYPES.map(c => {
      let diffSq = 0;
      activeAxisKeys.forEach(k => {
        diffSq += Math.pow(axes[k] - c.target[k], 2) * (baseAxisWeights[k] * weightScale);
      });

      // [공정 제약 1] 전국 순환근무 불가 (Q1 === 1) 반영
      if (isRelocationDealbreaker) {
        if (c.id === 'con_site' || c.id === 'cm') {
          diffSq += 3800; // 전국 현장 순환 감리/시공
        } else if (c.id === 'public') {
          // 주요 SOC 공기업은 전국 순환이 기본이므로 적정 페널티 부여 (단, 지방직 공무원은 정주 가능)
          diffSq += 1600;
        }
      }

      // [공정 제약 2] 야근/초과근무 불가 (Q2 === 1) 반영 (설계사 및 시공사 모두 공정 적용)
      if (isOvertimeDealbreaker) {
        if (c.id === 'con_site') {
          diffSq += 3800; // 조기출근 및 타설 연장근무
        } else if (c.id === 'eng_struct' || c.id === 'eng_road') {
          diffSq += 2800; // 성과품 납품 마감 집중 야근
        } else if (c.id === 'con_office') {
          diffSq += 2200; // 월말 기성 및 계약 심의 야근
        }
      }

      const dist = Math.sqrt(diffSq);
      let matchScore = Math.max(30, Math.min(98, Math.round(100 - (dist * 0.38))));

      // 3. 실제 응답 기반 충돌 조건(Clashes) 산출
      const clashItems = [];
      if (isRelocationDealbreaker) {
        if (c.id === 'con_site' || c.id === 'cm') {
          clashItems.push('전국 순환근무 불가(Q1=1) ↔ 2~3년 주기 전국 현장 숙소 순환 생활 요건 충돌');
        } else if (c.id === 'public') {
          clashItems.push('전국 순환근무 불가(Q1=1) ↔ 주요 SOC 공기업(LH, 도공, 수공 등) 전국 지사 순환근무 충돌 (※ 당해 지자체 평생 정주 희망 시 "토목직 지방직 공무원" 권장)');
        }
      }

      if (isOvertimeDealbreaker) {
        if (c.id === 'con_site') {
          clashItems.push('야근·조기출근 불가(Q2=1) ↔ 아침 7시 TBM 조기출근 및 콘크리트 타설 연장근무 상존');
        } else if (c.id === 'eng_struct' || c.id === 'eng_road') {
          clashItems.push('야근 불가(Q2=1) ↔ 설계 성과품 납품 마감 및 보완 심의 시즌 집중 야근 발생');
        } else if (c.id === 'con_office') {
          clashItems.push('야근 불가(Q2=1) ↔ 월말 기성 청구 및 변경 계약 심의 시즌 집중 야근 발생');
        }
      }

      if (a[3] === 1 && ['con_site', 'con_office', 'eng_struct', 'eng_road', 'cm'].includes(c.id)) {
        clashItems.push('정년 고용 안정성 최우선(Q3=1) ↔ 민간 건설 경기 및 수주 실적에 따른 고용 변동성 감안 필요');
      }

      let clashNotice = '';
      if (clashItems.length === 0) {
        clashNotice = '<span class="text-emerald-700 font-bold text-xs flex items-center gap-1.5"><i class="fa-solid fa-circle-check text-emerald-600"></i> 이번 응답과 설정된 기본 규칙 기준에서는 큰 근무 여건 충돌이 확인되지 않았습니다 (※ 실제 지원 시 세부 공고의 근무지·근무형태 확인 권장).</span>';
      } else {
        clashNotice = clashItems.map(item => '<div class="text-amber-900 font-medium text-xs flex items-start gap-1.5 mb-1 last:mb-0"><i class="fa-solid fa-triangle-exclamation text-amber-600 mt-0.5 shrink-0"></i><span>' + item + '</span></div>').join('');
      }

      // 4. 학생 실제 응답 기반 동적 추천 배경 (비선택 문항 왜곡 원천 차단)
      let dynamicReason = '';
      const matchedReasons = [];
      const checkConditions = [];
      let roleDesc = '';

      if (c.id === 'eng_struct') {
        roleDesc = '구조설계는 교량·터널·건축물 등 구조물의 안전성을 역학적으로 해석하고 도면화하는 전문 기술직입니다.';
        if (isKnown(4) && a[4] >= 3) matchedReasons.push('CAD 및 수치 모델링 중심 분석(Q4)');
        if (isKnown(8) && a[8] >= 3) matchedReasons.push('설계 허용오차 및 공학적 엄밀성 검증(Q8)');
        if (a[1] <= 2) matchedReasons.push('거주지 안정 및 도심 오피스 상주(Q1)');
        if (a[10] === 2) matchedReasons.push('전문 라이선스(기술사)(Q10)');
        if (a[12] >= 3) matchedReasons.push('입사 후 기술사 자격 취득 관심(Q12)');
        if (a[2] <= 2) checkConditions.push('설계 성과품 납품 시즌의 집중 근무 여건');
        if (isKnown(4) && a[4] < 3) checkConditions.push('장시간 컴퓨터 해석 툴을 다루는 전산 설계 환경 적응도');
      } else if (c.id === 'con_site') {
        roleDesc = '시공 직무는 설계도면과 시방서를 바탕으로 현장에서 인력·장비·공정을 직접 총괄하여 구조물을 구축하는 실무입니다.';
        if (isKnown(4) && a[4] <= 2) matchedReasons.push('현장 중심의 활동성(Q4)');
        if (isKnown(5) && a[5] >= 3) matchedReasons.push('현장 작업자와의 소통 및 공정 조율(Q5)');
        if (a[3] >= 3) matchedReasons.push('초기 빠른 종잣돈 마련 및 실질적 현금 보상(Q3)');
        if (a[10] === 3) matchedReasons.push('대형 프로젝트 총괄 및 자산 형성(Q10)');
        if (a[1] >= 3) matchedReasons.push('전국 현장 프로젝트 근무 수용(Q1)');
        if (a[1] <= 2) checkConditions.push('2~3년 단위의 전국 현장 이동 여건');
        if (a[2] <= 2) checkConditions.push('조기 출근(TBM) 및 현장 비상 대응 스케줄');
      } else if (c.id === 'public') {
        roleDesc = '공공부문은 국가 및 지자체 사회간접자본(SOC) 사업을 발주하고 인허가 및 공공 품질을 감독하는 관리직입니다.';
        if (a[3] <= 2) matchedReasons.push('정년 60세 고용 안정성과 예측 가능한 일정(Q3)');
        if (a[10] === 1) matchedReasons.push('고용 안정성과 규칙적인 일상(Q10)');
        if (a[10] === 5) matchedReasons.push('공공 인프라 품질 보장 및 공익 사명감(Q10)');
        if (a[11] >= 3) matchedReasons.push('필기시험(NCS/전공) 준비 레이스 감수(Q11)');
        if (a[2] <= 2) matchedReasons.push('정시 퇴근과 규칙적인 워라밸(Q2)');
        if (a[11] <= 2) checkConditions.push('공기업 NCS 및 공무원 전공 필기시험 준비 기간');
        if (a[1] <= 2) checkConditions.push('메이저 공기업의 전국 지사 순환근무 여건 (지자체 공무원은 관내 정주)');
      } else if (c.id === 'cm') {
        roleDesc = '건설사업관리(CM)는 발주처를 대행하여 시공사가 도면과 시방서대로 적합하게 시공하는지 검측·승인하는 품질 감독직입니다.';
        if (a[10] === 5) matchedReasons.push('공공 인프라 품질 보장 및 현장 안전 총괄(Q10)');
        if (a[10] === 3) matchedReasons.push('대형 프로젝트 총괄 및 관리(Q10)');
        if (a[10] === 1) matchedReasons.push('고용 안정성과 규칙적 일정(Q10)');
        if (isKnown(8) && a[8] >= 3) matchedReasons.push('시방서·도면 기준에 따른 품질 검측(Q8)');
        if (isKnown(9) && a[9] >= 3) matchedReasons.push('발주처·시공사 간 절차 기반 조율(Q9)');
        if (a[3] >= 3) matchedReasons.push('안정성과 실무의 균형(Q3)');
        if (a[1] <= 2) checkConditions.push('감리 배치 기준에 따른 현장 상주 및 이동 여건');
        if (isKnown(5) && a[5] < 3) checkConditions.push('시공사 및 협력업체와의 검측 및 품질 지적 소통 방식');
      } else if (c.id === 'con_office') {
        roleDesc = '시공 공무·기획은 실행예산 편성, 하도급 계약, 기성 청구 및 설계변경으로 공사 수익과 행정을 총괄하는 요직입니다.';
        if (isKnown(4) && a[4] >= 3) matchedReasons.push('도면 검토 및 전산 데이터 분석(Q4)');
        if (isKnown(9) && a[9] >= 3) matchedReasons.push('계약·예산 조율 및 다자간 협의(Q9)');
        if (a[1] <= 3) matchedReasons.push('도심 본사 또는 현장 사무소 상주(Q1)');
        if (a[2] <= 2) checkConditions.push('기성 청구 및 입찰 마감 시즌의 집중 근무 여건');
      } else if (c.id === 'eng_road') {
        roleDesc = '도로·철도 설계는 국토 간선 교통망의 종횡단 선형을 계획하고 대형 인프라 사업 성과품을 총괄하는 엔지니어링 직무입니다.';
        if (isKnown(4) && a[4] >= 3) matchedReasons.push('전산 도면화 및 선형 계획 분석(Q4)');
        if (isKnown(8) && a[8] >= 3) matchedReasons.push('설계 기준 준수 및 도면 간섭 검토(Q8)');
        if (a[1] <= 2) matchedReasons.push('희망 지역 본사·사무실 중심 근무 선호(Q1)');
        if (a[2] <= 2) checkConditions.push('턴키·기본설계 납품 마감 시 집중 야근 일정');
      } else if (c.id === 'pivot_pf_it') {
        roleDesc = '신산업 피보팅은 스마트건설 기술(BIM, 디지털 트윈)이나 인프라 금융(PF, 대체투자)을 융합하는 성장 분야입니다.';
        if (a[10] === 4) matchedReasons.push('신기술 융합(IT/BIM) 및 금융·개발(Q10)');
        if (isKnown(4) && a[4] >= 3) matchedReasons.push('소프트웨어 및 3D 데이터 모델링 관심(Q4)');
        if (a[1] <= 2) matchedReasons.push('거주지 안정 및 도심 오피스 상주(Q1)');
        checkConditions.push('토목공학 기초 위에 추가적인 코딩·데이터 역량 또는 금융 지식 학습');
      } else if (c.id === 'safety_esg') {
        roleDesc = '건설안전·ESG는 건설현장의 위험성평가를 주도하고 산업재해를 예방하며 기업의 안전보건체계를 점검하는 법정 전문직입니다.';
        if (a[10] === 5) matchedReasons.push('현장 안전 총괄 및 공익 사명감(Q10)');
        if (isKnown(5) && a[5] >= 3) matchedReasons.push('현장 안전보건 협의 및 근로자 소통(Q5)');
        if (a[11] <= 3) matchedReasons.push('직무 자격 중심의 실무 진입(Q11)');
        checkConditions.push('중대재해처벌법 및 산업안전보건법 관련 법적 선임 책임 범위');
      } else {
        roleDesc = c.tagline;
      }

      if (matchedReasons.length > 0) {
        dynamicReason = matchedReasons.join(', ') + '을(를) 중요시하는 응답 성향이 반영되어 ' + c.name + '을(를) 탐색 후보로 제시했습니다. ';
      } else {
        dynamicReason = '전반적인 6축 선호 성향 밸런스에 따라 ' + c.name + '을(를) 탐색 후보로 제시했습니다. ';
      }

      if (checkConditions.length > 0) {
        dynamicReason += '다만, [' + checkConditions.join(', ') + ']에 대한 사전 확인이 권장됩니다. ';
      }
      dynamicReason += roleDesc;

      return {
        ...c,
        matchScore,
        clashItems,
        clashNotice,
        dynamicReason
      };
    }).sort((x, y) => y.matchScore - x.matchScore);

    const top1 = scoredCareers[0];
    const top2 = scoredCareers[1];
    const top3 = scoredCareers[2];

    // Q11 수험 준비 여건 매핑
    const q11Val = a[11] || 3;
    let q11Label = '1년 준비 표준형';
    if (q11Val <= 2) {
      q11Label = '단기 속전속결형 (6개월 내)';
    } else if (q11Val === 3) {
      q11Label = '1년 로드맵 균형형';
    } else {
      q11Label = '장기 수험 몰입형 (1~2년+)';
    }

    // [v10.0 UPDATED] 신분 선택('pre' vs 'univ')과 미경험 응답('잘 모르겠어요'=0) 분리
    // - 신분 선택: 과제의 수준과 대상 결정 (재학생이 미경험 문항 1개를 골라도 입학 준비생으로 강제 전환하지 않음)
    // - 미경험 응답: 해당 문항만 점수 산출에서 제외
    // - 결과 안내: 실제 제공한 과제와 동일한 내용 표시
    const savedQuizAud = safeStorage.getItem('civil_quiz_audience');
    const effectiveQuizAud = savedQuizAud || window.currentQuizAudience || ((typeof FEED_STATE !== 'undefined' && (FEED_STATE.status === 'pre' || FEED_STATE.grade === 'pre')) ? 'pre' : 'univ');
    const isPreStudent = (effectiveQuizAud === 'pre');
    const btnPreHeader = document.getElementById('quiz-aud-btn-pre');
    const btnUnivHeader = document.getElementById('quiz-aud-btn-univ');
    if (btnPreHeader && btnUnivHeader) {
      btnPreHeader.setAttribute('aria-pressed', isPreStudent ? 'true' : 'false');
      btnUnivHeader.setAttribute('aria-pressed', !isPreStudent ? 'true' : 'false');
      if (isPreStudent) {
        btnPreHeader.className = 'px-2.5 py-1 rounded-lg text-[11.5px] font-bold border transition cursor-pointer bg-teal-600 text-white border-teal-600 shadow-2xs';
        btnUnivHeader.className = 'px-2.5 py-1 rounded-lg text-[11.5px] font-bold border transition cursor-pointer bg-white text-ink-600 border-ink-200 hover:bg-brand-50';
      } else {
        btnPreHeader.className = 'px-2.5 py-1 rounded-lg text-[11.5px] font-bold border transition cursor-pointer bg-white text-ink-600 border-ink-200 hover:bg-teal-50';
        btnUnivHeader.className = 'px-2.5 py-1 rounded-lg text-[11.5px] font-bold border transition cursor-pointer bg-brand-600 text-white border-brand-600 shadow-2xs';
      }
    }

    const resBox = document.getElementById('quiz-result');
    resBox.innerHTML = `
      <!-- 탐색 완료 헤더 및 버튼 -->
      <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 mb-4 border-b border-ink-100">
        <div>
          <span class="px-2.5 py-0.5 rounded-full text-xs font-extrabold bg-brand-50 text-brand-700 border border-brand-200 inline-block mb-1">
            🎯 12문항 진로 선호 탐색 완료
          </span>
          <h3 class="text-base sm:text-xl font-extrabold text-ink-900 tracking-tight">
            진로 선호 탐색 추천 결과
          </h3>
        </div>
        <div class="flex items-center gap-2 shrink-0">
          <button type="button" onclick="restartQuiz()" class="px-3 py-1.5 rounded-xl border border-ink-200 bg-white hover:bg-ink-50 text-ink-700 text-xs font-bold flex items-center gap-1.5 transition shadow-xs">
            <i class="fa-solid fa-rotate-left text-xs"></i>
            <span>답변 수정</span>
          </button>
          <button type="button" onclick="copyQuizSummary('${top1.name}', ${top1.matchScore}, '${top2.name}', '${top3.name}', '${q11Label}')" class="px-3 py-1.5 rounded-xl border border-ink-200 bg-white hover:bg-ink-50 text-ink-700 text-xs font-bold flex items-center gap-1.5 transition shadow-xs">
            <i class="fa-regular fa-copy text-xs"></i>
            <span>결과 복사</span>
          </button>
        </div>
      </div>

      <!-- [v10.0 UPDATED] 대상별(입학 준비생 vs 재학생·취준생) 90일 과제 전환 바 -->
      <div class="mb-4 p-3 sm:p-3.5 rounded-2xl ${isPreStudent ? 'bg-teal-50/90 border border-teal-200' : 'bg-slate-50 border border-ink-200/80'} flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 text-xs">
        <div class="flex items-center gap-2">
          <span class="px-2 py-0.5 rounded-md font-extrabold ${isPreStudent ? 'bg-teal-700 text-white' : 'bg-brand-600 text-white'} text-[11px] shrink-0">
            ${isPreStudent ? '🌱 입학 준비생 맞춤 과제' : '🎓 재학생·취준생 맞춤 과제'}
          </span>
          <span class="text-ink-800 font-bold">
            ${isPreStudent
              ? '기사·어학 대신 고교 수학·물리 복습과 지원 대학 교육과정 비교 과제를 안내합니다.'
              : '전공 이수·기사 자격증·어학·실습 중심의 90일 취업 준비 과제를 안내합니다.'}
          </span>
        </div>
        <div class="flex items-center gap-1.5 shrink-0">
          <button type="button" onclick="setQuizAudience('pre')" aria-pressed="${isPreStudent ? 'true' : 'false'}" class="px-2.5 py-1.5 rounded-xl font-extrabold text-[11.5px] transition cursor-pointer ${isPreStudent ? 'bg-teal-700 text-white shadow-2xs' : 'bg-white text-ink-600 border border-ink-200 hover:bg-teal-50'}">
            🌱 입학 준비생 과제
          </button>
          <button type="button" onclick="setQuizAudience('univ')" aria-pressed="${!isPreStudent ? 'true' : 'false'}" class="px-2.5 py-1.5 rounded-xl font-extrabold text-[11.5px] transition cursor-pointer ${!isPreStudent ? 'bg-brand-600 text-white shadow-2xs' : 'bg-white text-ink-600 border border-ink-200 hover:bg-brand-50'}">
            🎓 재학생·취준생 과제
          </button>
        </div>
      </div>

      <!-- 근무 여건 제약(Dealbreaker) 반영 안내 배너 (Q1=1 또는 Q2=1 선택 시만 노출) -->
      ${(isRelocationDealbreaker || isOvertimeDealbreaker) ? `
        <div class="mb-4 p-3.5 bg-rose-50/90 border border-rose-200 rounded-2xl text-xs text-rose-900 leading-relaxed">
          <div class="flex items-center gap-2 font-extrabold text-rose-800 mb-1">
            <i class="fa-solid fa-filter-circle-xmark"></i>
            <span>근무 여건 필수 제약 반영 안내</span>
          </div>
          <div class="space-y-1 text-[11.5px] text-rose-800">
            ${isRelocationDealbreaker ? '<div>• <strong>전국 순환근무 불가(Q1=1):</strong> 전국 현장 숙소 순환(시공 현장/감리) 및 메이저 공기업 순환 직무의 추천 순위가 조정되었습니다.</div>' : ''}
            ${isOvertimeDealbreaker ? '<div>• <strong>야근 불가(Q2=1):</strong> 조기출근/타설 연장근무(시공) 및 납기 마감 집중 야근(설계사) 직무에 대한 조건 충돌이 반영되었습니다.</div>' : ''}
          </div>
        </div>
      ` : ''}

      ${unknownCount > 0 ? `
        <div class="mb-4 p-3.5 bg-emerald-50/90 border border-emerald-200 rounded-2xl text-xs text-emerald-950 leading-relaxed flex items-start gap-2.5">
          <i class="fa-solid fa-seedling text-emerald-600 mt-0.5 shrink-0"></i>
          <div>
            <strong>🌱 미경험 문항(${unknownCount}개) 점수 산출 제외(중립 반영 안내):</strong> 아직 경험해보지 못한 실무 문항('잘 모르겠어요')은 3점(중간값)으로 임의 계산하지 않고 해당 축 점수 산출에서 제외했습니다. ${isPreStudent ? '현재 선택된 <strong>입학 준비생 맞춤 과제</strong>에 따라 아래 90일 계획은 <strong>고교 수학·물리 복습과 대학 교육과정 비교</strong>로 안내합니다.' : '현재 선택된 <strong>재학생·취준생 맞춤 과제</strong>에 따라 아래 90일 계획은 <strong>전공 이수·기사 자격증·실무 준비</strong> 기준으로 안내합니다(입학 준비생 과제가 필요하면 상단 [🌱 입학 준비생 과제] 버튼을 눌러 전환하세요).'}
          </div>
        </div>
      ` : ''}
      ${isPreStudent ? `
        <div class="mb-4 p-3.5 bg-teal-50/90 border border-teal-200 rounded-2xl text-xs text-teal-950 leading-relaxed flex items-start gap-2.5">
          <i class="fa-solid fa-graduation-cap text-teal-700 mt-0.5 shrink-0"></i>
          <div>
            <strong>🌱 입학 준비생 맞춤 안내:</strong> 아직 대학 전공이나 기사 자격증을 준비할 단계가 아니므로, 입학 전 가장 효과적인 <strong>고교 수학·물리 핵심 단원 복습과 지원 대학 교육과정 비교</strong> 과제를 중심으로 안내합니다.
            <button type="button" onclick="closeQuizModal(); openCivilIntroModal('intro-sec-major-choice');" class="ml-1 underline font-extrabold text-teal-800 hover:text-teal-950 cursor-pointer">학과 선택 가이드(토목 vs 건축·도시·환경) 보기 →</button>
          </div>
        </div>
      ` : ''}
      <!-- 단기 취업 희망 참고 안내 배너 (Q11: 6개월 내 빠른 취업 선호 시 노출, 재학생·취준생 모드에서만) -->
      ${(!isPreStudent && q11Val <= 2) ? `
        <div class="mb-4 p-3 bg-blue-50/80 border border-blue-200 rounded-xl text-xs text-blue-900 flex items-start gap-2">
          <i class="fa-solid fa-clock text-blue-600 mt-0.5 shrink-0"></i>
          <div>
            <strong>단기 취업(6개월 내) 희망 참고:</strong> 빠른 실무 투입을 선호하시는 경우, 장기 전업 수험(1~2년)이 수반되는 국가직 7급 등보다는 하반기 대기업 시공사 및 중견·대형 설계사 신입 공채 또는 인턴·체험형 현장실습을 우선 검토하시기 바랍니다.
          </div>
        </div>
      ` : ''}

      <!-- 추천 후보 직무 카드 (TOP 3) -->
      <div class="space-y-4 mb-6">
        ${[
          { rankLabel: '🥇 1순위 추천 직무', rankBadge: 'bg-brand-500 text-white', job: top1 },
          { rankLabel: '🥈 2순위 추천 직무', rankBadge: 'bg-slate-700 text-white', job: top2 },
          { rankLabel: '🥉 3순위 대안 직무', rankBadge: 'bg-slate-500 text-white', job: top3 }
        ].map(({ rankLabel, rankBadge, job }) => {
          const activeNextAction = isPreStudent ? (job.preNextAction || job.nextAction) : job.nextAction;
          const activePlan90 = isPreStudent ? (job.prePlan90 || job.plan90) : job.plan90;
          return `
          <div class="p-4 sm:p-5 rounded-2xl bg-white border border-ink-100 shadow-soft hover:shadow-lift transition">
            <!-- 카드 헤더 -->
            <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-2.5 mb-2.5 border-b border-ink-100">
              <div class="flex items-center gap-2 flex-wrap">
                <span class="px-2.5 py-0.5 rounded-md text-xs font-black ${rankBadge}">
                  ${rankLabel}
                </span>
                <h4 class="text-sm sm:text-base font-black text-ink-900">
                  ${job.name}
                </h4>
              </div>
              <span class="px-2.5 py-0.5 rounded-full bg-brand-50 text-brand-700 font-extrabold text-xs border border-brand-200 self-start sm:self-auto">
                응답 기반 탐색 추천
              </span>
            </div>

            <!-- 태그라인 -->
            <p class="text-xs text-ink-500 mb-2.5 font-medium">
              ${job.tagline}
            </p>

            <!-- 추천 이유 (학생 응답 선호 연결) -->
            <div class="p-3 rounded-xl bg-brand-50/70 border border-brand-100 text-ink-800 text-xs sm:text-[13px] font-medium leading-relaxed mb-2.5">
              <strong class="text-brand-700">💡 추천 배경:</strong> ${job.dynamicReason}
            </div>

            <!-- 확인할 근무 조건 (실제 충돌 요인) -->
            <div class="p-3 rounded-xl ${job.clashItems.length ? 'bg-amber-50/90 border border-amber-200 text-amber-900' : 'bg-slate-50 border border-slate-200 text-slate-700'} text-xs mb-3 leading-relaxed">
              <strong class="block mb-1 text-ink-900">📋 확인할 근무 조건:</strong>
              ${job.clashNotice}
            </div>

            <!-- 액션 버튼 -->
            <div class="flex items-center justify-between gap-2 pt-1 flex-wrap">
              <button type="button" onclick="closeQuizModal(); switchMainTab(null, '${job.anchor}');" class="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-ink-900 hover:bg-brand-600 text-white font-bold text-xs shadow-xs transition">
                <span>${job.category} 상세 가이드 보기</span>
                <i class="fa-solid fa-arrow-right text-[10px]"></i>
              </button>
              ${isPreStudent ? `
                <button type="button" onclick="closeQuizModal(); openCivilIntroModal('intro-sec-major-choice');" class="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-teal-50 hover:bg-teal-100 text-teal-800 border border-teal-200 font-bold text-xs transition cursor-pointer">
                  <span>🏫 학과 선택 &amp; 대학 교육과정 비교법</span>
                  <i class="fa-solid fa-arrow-right text-[10px]"></i>
                </button>
              ` : ''}
            </div>

            <!-- 접이식 세부 실천 로드맵 -->
            <details class="mt-3 pt-2.5 border-t border-ink-100 text-xs text-ink-600" ${isPreStudent ? 'open' : ''}>
              <summary class="cursor-pointer font-bold text-ink-500 hover:text-brand-600 flex items-center justify-between">
                <span>🔍 ${isPreStudent ? '입학 준비생 권장 과제 &amp; 입학 전 90일 기초 계획' : '다음 권장 과제 &amp; 90일 로드맵 확인'}</span>
                <span class="text-[10px] text-brand-600 font-bold">상세 펼치기 ▾</span>
              </summary>
              <div class="mt-3 space-y-2 pt-2 border-t border-ink-100/60 leading-relaxed">
                <p><strong>• ${isPreStudent ? '입학 전 권장 준비:' : '다음 학기 권장 과제:'}</strong> ${activeNextAction}</p>
                <p><strong>• 대표 기업/기관:</strong> ${job.companies}</p>
                <div class="p-2.5 rounded-xl ${isPreStudent ? 'bg-teal-50/70 border border-teal-100 text-teal-950' : 'bg-ink-50'} text-[11.5px] leading-relaxed">
                  <strong class="text-ink-900 block mb-1">📅 ${isPreStudent ? '입학 준비생 90일 기초 다지기 (고교 수학·물리 복습 &amp; 교육과정 비교):' : '90일 집중 실천 로드맵:'}</strong>
                  ${activePlan90.map((p, idx) => '<div>' + (idx+1) + '. ' + p + '</div>').join('')}
                </div>
              </div>
            </details>
          </div>
          `;
        }).join('')}
      </div>

      <!-- 하단 네비게이션 버튼 바 -->
      <div class="p-4 rounded-2xl bg-ink-50 border border-ink-100 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs">
        <div class="flex items-center gap-2 w-full sm:w-auto flex-wrap">
          <button type="button" onclick="closeQuizModal(); navigateToPlannerSection();" class="w-full sm:w-auto px-4 py-2.5 rounded-xl bg-amber-600 hover:bg-amber-700 text-white font-extrabold flex items-center justify-center gap-1.5 transition shadow-soft">
            <i class="fa-solid fa-calendar-check text-xs"></i>
            <span>내 준비 계획표 열기</span>
          </button>
          <button type="button" onclick="closeQuizModal(); switchMainTab('explorer', 'explorer');" class="w-full sm:w-auto px-4 py-2.5 rounded-xl bg-brand-500 hover:bg-brand-600 text-white font-extrabold flex items-center justify-center gap-1.5 transition shadow-soft">
            <i class="fa-solid fa-compass-drafting text-xs"></i>
            <span>설계사 8대 부서 둘러보기</span>
          </button>
          <button type="button" onclick="restartQuiz()" class="w-full sm:w-auto px-4 py-2.5 rounded-xl border border-ink-200 bg-white hover:bg-ink-50 text-ink-700 font-extrabold flex items-center justify-center gap-1.5 transition shadow-xs">
            <i class="fa-solid fa-rotate-left text-xs"></i>
            <span>다시 탐색하기 (답변 수정)</span>
          </button>
          <button type="button" onclick="copyQuizSummary('${top1.name}', ${top1.matchScore}, '${top2.name}', '${top3.name}', '${q11Label}')" class="w-full sm:w-auto px-4 py-2.5 rounded-xl border border-ink-200 bg-white hover:bg-ink-50 text-ink-700 font-extrabold flex items-center justify-center gap-1.5 transition">
            <i class="fa-regular fa-copy text-xs"></i>
            <span>결과 복사</span>
          </button>
        </div>
        <button type="button" onclick="closeQuizModal()" class="w-full sm:w-auto px-4 py-2.5 rounded-xl border border-ink-200 text-ink-500 hover:bg-ink-100 font-bold transition">
          창 닫기
        </button>
      </div>

      <!-- 접이식 탐색 알고리즘 안내 -->
      <details class="mt-3 p-3.5 rounded-xl bg-slate-50 border border-slate-200 text-slate-600 text-xs">
        <summary class="cursor-pointer font-bold text-slate-700 flex items-center justify-between">
          <span>ℹ️ 6축 선호 지표 및 탐색 산출 기준 안내</span>
          <span class="text-[10px]">기준 펼치기 ▾</span>
        </summary>
        <div class="mt-2.5 pt-2 border-t border-slate-200 text-[11.5px] leading-relaxed space-y-1">
          <div>• <strong>6축 지표:</strong> 현장성(${axes.field !== null ? axes.field + '점' : '산출 제외'}), 기술성(${axes.tech !== null ? axes.tech + '점' : '산출 제외'}), 안정성(${axes.stability !== null ? axes.stability + '점' : '산출 제외'}), 소통(${axes.comm !== null ? axes.comm + '점' : '산출 제외'}), 보상(${axes.reward !== null ? axes.reward + '점' : '산출 제외'}), 유동성(${axes.mobility !== null ? axes.mobility + '점' : '산출 제외'})</div>
          <div>• <strong>'잘 모르겠어요' 처리 기준:</strong> 미경험 문항('잘 모르겠어요')은 3점(중간값)으로 치환하지 않고 해당 축의 점수 산출에서 제외하며, 실제 응답한 문항들의 가중평균으로만 축 점수를 산출합니다(축 전체 문항이 보류된 경우 해당 축은 거리 계산에서 제외).</div>
          <div>• <strong>매칭 방식:</strong> 8대 진로 아키타입 기준 벡터와의 가중 유클리드 거리 및 근무 여건 제약(Q1 전국순환, Q2 야근) 공정 필터링 적용</div>
          <div>• <strong>결과 활용:</strong> 본 진로 선호 탐색은 법적·공식 채용 당락을 결정하지 않으며, 학부생의 진로 탐색 및 교수·선배 상담 기초 자료로 활용을 권장합니다.</div>
        </div>
      </details>
    `;

    // [중요] 설문 진행 뷰 숨김, 결과 뷰 표시, 모달 스크롤 최상단 리셋 복구
    const quizContent = document.getElementById('quiz-content');
    if (quizContent) quizContent.classList.add('hidden');
    resBox.classList.remove('hidden');
    const modalWrap = document.getElementById('quiz-modal');
    if (modalWrap) modalWrap.scrollTop = 0;
    safeStorage.setItem('civil_quiz_completed', 'true');
  };

  // 배경 클릭 시 닫기 (ESC는 모달 스택 매니저가 일원화 처리)
  /* ESC handling moved to window._activeModalStack controller */

  window.addEventListener('click', function(e) {
    const quizModal = document.getElementById('quiz-modal');
    const detailModal = document.getElementById('detail-modal');
    if (e.target === quizModal || (e.target && e.target.classList && e.target.classList.contains('modal-backdrop-wrap'))) closeQuizModal();
    if (e.target === detailModal || (e.target && e.target.classList && e.target.classList.contains('detail-backdrop-wrap'))) closeDetailModal();
    const vsModal = document.getElementById('vs-modal');
    if (e.target === vsModal || (e.target && e.target.classList && e.target.classList.contains('vs-backdrop-wrap'))) closeVSModal();
  });

  
  /* ------------------------------------------------------------------
   * 8. 저작권 보호 및 소스 코드 보안 락 (Anti-Tampering & Anti-DevTools)
   * ------------------------------------------------------------------ */
  // [안내] 포트폴리오 열람 및 검토 편의를 위해 우클릭 및 개발자 도구 단축키 제한을 전면 해제하였습니다.
  window.addEventListener('DOMContentLoaded', () => {
    loadSavedChecklist();
    if (typeof syncTargetCompanyMetaUI === 'function') syncTargetCompanyMetaUI();
    // [v7.0 NEW] Hash 라우터 초기 구동 및 데이터 카드 렌더링
    if (typeof handleHashRoute === 'function') {
      handleHashRoute();
    } else if (typeof switchMainTab === 'function') {
      switchMainTab('careers', null, false);
    }
    if (typeof renderTossFeedCard === 'function') {
      renderTossFeedCard();
    }
    if (typeof selectGradeTab === 'function') {
      selectGradeTab('g12');
    }
  });


  /* ==================================================================
   * [v4.1 ENGINE] 1. 직무별 하루 일과 예시 타임라인 데이터 & 인터랙션
   * ================================================================== */
  let currentRoutineTrack = 'con';
  let currentRoutineRank = 'fresh';

  const ROUTINE_DATA = {
    // 1. 시공사
    con: {
      title: '대형 종합건설사 현장',
      fresh: [
        { time: '06:50', icon: '🚗', title: '현장 숙소 출발 & 현장사무실 도착', desc: '작업복, 각반, 안전화 착용 및 오늘 타설·철근 배근 도면 최종 확인' },
        { time: '07:00', icon: '📢', title: 'TBM (위험예지활동) & 아침 체조', desc: '수백 명의 협력업체 반장·작업자들과 당일 고소작업·중장비 안전수칙 교육' },
        { time: '08:30', icon: '🏗️', title: '오전 현장 시공 관리 & 작업 지시', desc: '철근 간격 검측, 거푸집 동바리 결속 상태 확인 및 하도급사 공정 조율' },
        { time: '11:30', icon: '🍱', title: '현장식당 점심 식사 & 30분 꿀잠', desc: '협력업체 소장님들과 식사 후 사무실 야전침대에서 체력 비축 낮잠' },
        { time: '14:00', icon: '🧪', title: '감리단 합동 검측 (레미콘 시험 입회)', desc: '감리원 입회 하에 슬럼프 시험, 공기량 측정, 압축강도 공시체 제작' },
        { time: '16:30', icon: '📋', title: '작업일보 작성 & 내일 자재 발주', desc: '오늘 투입된 인원·장비 집계 및 내일 레미콘 루베(m³) 예약 확정' },
        { time: '17:30~', icon: '🌅', title: '저녁 일일 공정회의 & 야간 타설 없으면 퇴근', desc: '야간 콘크리트 타설이 없는 날은 숙소로 복귀하여 헬스 및 저녁 휴식' }
      ],
      senior: [
        { time: '07:30', icon: '☕', title: '출근 & 당일 핵심 공정 체크', desc: '후배 기사들이 올린 TBM 결과 확인 및 크리티컬 패스(CP) 공정 점검' },
        { time: '09:00', icon: '💰', title: '설계변경 내역서 및 기성 청구 검토', desc: '발주처에 청구할 이번 달 공사비 기성 및 설계변경 변경계약 서류 작성' },
        { time: '11:30', icon: '🤝', title: '발주처 감독관 & 감리단장 점심 미팅', desc: '당일 콘크리트 타설 및 주요 공종 품질 검측 현장 입회 스케줄 사전 조율' },
        { time: '14:00', icon: '⚖️', title: '하도급 협력업체 기성 정산 & 단가 협상', desc: '철근/토공 하도급사 청구 내역 대조 및 원가 절감(VE) 방안 협의' },
        { time: '16:00', icon: '📊', title: '본사 사업관리팀 월간 공정 보고서 송부', desc: '예산 집행률, 안전 점검 결과 및 공정률 차트 본사 보고' },
        { time: '18:00', icon: '📜', title: '퇴근 후 토목시공기술사 스터디', desc: '현장 노하우를 바탕으로 기술사 1차 필기 기출문제 풀이 및 체력 관리' }
      ]
    },

    // 2. 설계사
    eng: {
      title: '종합 엔지니어링 설계사 본사',
      fresh: [
        { time: '08:50', icon: '☕', title: '수도권 본사 출근 & 모닝 커피', desc: '양재/안양/강남 본사 오피스 출근, 오늘 작성할 계산서 일정 확인' },
        { time: '09:30', icon: '💻', title: 'MIDAS Civil 구조 모델링 & 수치해석', desc: '교량 상부 슬래브 하중 조합 계산 및 모멘트 다이어그램 해석' },
        { time: '11:30', icon: '🍽️', title: '도심 맛집 점심 & 동기 산책', desc: '오피스 상권 맛집 탐방 및 선배들과 차분한 티타임' },
        { time: '13:30', icon: '📐', title: 'AutoCAD 도면 작도 & 배근 간격 검수', desc: '해석 결과에 맞추어 철근 배근도 작성 및 소수점 오차 크로스체크' },
        { time: '16:00', icon: '📑', title: '도로공사/지자체 발주처 보완 공문 검토', desc: '심의 위원 지적 사항에 대한 기술적 비교 검토서 작성 보좌' },
        { time: '18:00~', icon: '🌿', title: '정시 퇴근 (납품 마감 주간엔 집중 근무)', desc: '평상시엔 정시 퇴근 후 자기계발, 과업 성과품 납품 1~2주 전엔 집중 근무' }
      ],
      senior: [
        { time: '09:00', icon: '📑', title: '출근 & 신규 인프라 턴키/입찰 심의 검토', desc: '국토부 기본계획 고시 확인 및 기술제안서(TK) 공법 비교 분석' },
        { time: '10:30', icon: '👥', title: '부서 간 간섭 회의 (구조-도로-지반-수자원)', desc: '교량 하부 교각 위치와 도로 선형 간섭 사항 조율 총괄' },
        { time: '13:30', icon: '🏛️', title: '발주처(도로공사/LH) 기술자문 회의 참석', desc: '총괄 책임기술인으로서 심의위원들 앞에서 설계 성과품 기술 브리핑' },
        { time: '16:00', icon: '✍️', title: '후배 엔지니어 구조계산서 최종 감수', desc: '단면력 계산 및 안전율 검토 확인 후 날인 결재' },
        { time: '18:30', icon: '🎓', title: '토목구조/토질및기초 기술사 활동 & 자문', desc: '지자체 설계심의위원 자문 참석 및 업계 기술 네트워크 관리' }
      ]
    },

    // 3. 공기업 / 공무원
    pub: {
      title: '주요 SOC 공기업 & 공무원',
      fresh: [
        { time: '08:50', icon: '🏛️', title: '지사 출근 & 온나라 전자결재 접수', desc: '오늘 접수된 국토부 시책 공문 및 시공사 제출 보고서 확인' },
        { time: '10:00', icon: '🚗', title: '관할 인프라 현장 안전 점검 패트롤', desc: '공사구간 교통통제 차선, 안전표지판 설치 상태 기습 현장 확인' },
        { time: '12:00', icon: '🥗', title: '사내 구내식당 식사 & 호수공원 산책', desc: '사내 동호회 활동 및 구내식당에서 여유로운 점심 시간' },
        { time: '13:30', icon: '📞', title: '지자체 인허가 협의 & 토지보상 민원 응대', desc: '토지 수용 관련 민원인 면담 및 시청 도로과 협의 공문 발송' },
        { time: '15:30', icon: '📝', title: '시공사 설계변경 요청 품의서 검토', desc: '현장 암반선 변경에 따른 공사비 증액 타당성 검토 및 내부 결재' },
        { time: '18:00', icon: '🏃', title: '정시 퇴근 (정시 소등제) & 저녁 헬스/취미', desc: '정시 소등일 활용, 사내 복지시설 이용 및 가족과의 저녁 시간 확보' }
      ],
      senior: [
        { time: '08:45', icon: '📰', title: '출근 & 국회/국토부 정책 동향 모니터링', desc: 'SOC 예산 국회 상임위 통과 현황 및 신규 노선 타당성조사 점검' },
        { time: '10:00', icon: '📊', title: '총사업비 변경(기재부 사전협의) 서류 주관', desc: '물가변동(ESC) 및 공기 연장에 따른 예산 승인 총괄' },
        { time: '14:00', icon: '⚖️', title: '감사원 감사 & 국회 국정감사 질의서 대비', desc: '과거 3년간 발주한 토목공사 설계변경 및 입찰 적격성 증빙 완비' },
        { time: '16:30', icon: '🤝', title: '팀원 직무 면담 및 공사감독관 현장 배치 조율', desc: '신입 기사들 업무 애로사항 청취 및 관할 지사 인력 안배' },
        { time: '18:00', icon: '🌿', title: '법정 정년 기반의 안정적 일상과 저녁 여가', desc: '예측 가능한 정규 근무와 법정 정년(60세)을 바탕으로 장기적 커리어 영위 (비상근무 편성 시 예외)' }
      ]
    },

    // 4. 감리 · CM
    cm: {
      title: '건설사업관리 (감리 · CM 엔지니어)',
      fresh: [
        { time: '08:30', icon: '🏢', title: '감리단 사무실 출근 & 당일 검측표 확인', desc: '시공사에서 전날 제출한 검측요청서(공종, 부위, 도면) 확인' },
        { time: '09:30', icon: '📐', title: '현장 배근 및 시공오차 정밀 검측', desc: '버니어캘리퍼스·레벨기로 철근 피복두께, 배근 간격이 시방서 기준치인지 점검' },
        { time: '11:30', icon: '🍲', title: '감리단 선배들과 여유 있는 점심', desc: '시공사와 독립된 감리단 전용 식당 이용 및 공정 논의' },
        { time: '13:30', icon: '🧪', title: '콘크리트 압축강도 공시체 파괴 시험 입회', desc: '시험실에서 28일 양생 공시체 압축강도 측정 확인 후 시험 성적서 서명' },
        { time: '15:30', icon: '⚠️', title: '불합격 부위 시정조치 요구서 발송', desc: '오차 초과 구간 사진 첨부하여 시공사에 재시공 지시 공문 발송' },
        { time: '17:30', icon: '📝', title: '일일 감리일지 전산 입력 & 정시 퇴근', desc: '일일 검측 일지 및 시험 기록 전산 등록 완료 후 정시 퇴근' }
      ],
      senior: [
        { time: '09:00', icon: '☕', title: '출근 & 발주처 주간 공정 보고', desc: '주간 계획 대비 실적률 분석 및 지연 공정 만회대책(Catch-up) 승인' },
        { time: '10:30', icon: '🏛️', title: '발주처-시공사 공사비 설계변경 중재 회의', desc: '양측 입장을 시방서와 계약조건에 입각해 공정하게 조율' },
        { time: '14:00', icon: '🛡️', title: '현장 특별 안전점검 및 중대재해 예방 확인', desc: '타워크레인, 비계 등 위험 기계장비 안전 인증서 재검수' },
        { time: '16:00', icon: '📜', title: '준공 검사 서류 및 PQ 기술인 등급 관리', desc: '특급 감리원 유지 및 다음 대형 프로젝트 수주를 위한 PQ 실적 관리' },
        { time: '18:00', icon: '👑', title: '지속 가능한 시니어 전문직 라이프 & 기술사 네트워킹', desc: '기술인협회 자문위원 활동 및 60대 이후에도 단장직 지속 가능' }
      ]
    }
  };

  window.switchRoutineTrack = function(track) {
    currentRoutineTrack = track;
    ['con', 'eng', 'pub', 'cm'].forEach(t => {
      const btn = document.getElementById('rt-tab-' + t);
      if (btn) {
        if (t === track) {
          btn.className = 'rt-track-btn flex-1 min-w-[100px] py-2 px-3 rounded-xl text-xs font-bold transition-all bg-white text-ink-900 shadow-xs';
        } else {
          btn.className = 'rt-track-btn flex-1 min-w-[100px] py-2 px-3 rounded-xl text-xs font-bold transition-all text-ink-600 hover:text-ink-900';
        }
      }
    });
    renderRoutineTimeline();
  };

  window.switchRoutineRank = function(rank) {
    currentRoutineRank = rank;
    const btnFresh = document.getElementById('rt-rank-fresh');
    const btnSenior = document.getElementById('rt-rank-senior');
    if (rank === 'fresh') {
      btnFresh.className = 'rt-rank-btn py-1.5 px-4 rounded-lg bg-brand-500 text-white shadow-xs transition-all';
      btnSenior.className = 'rt-rank-btn py-1.5 px-4 rounded-lg text-ink-600 hover:text-ink-900 transition-all';
    } else {
      btnFresh.className = 'rt-rank-btn py-1.5 px-4 rounded-lg text-ink-600 hover:text-ink-900 transition-all';
      btnSenior.className = 'rt-rank-btn py-1.5 px-4 rounded-lg bg-brand-500 text-white shadow-xs transition-all';
    }
    renderRoutineTimeline();
  };

  function renderRoutineTimeline() {
    const container = document.getElementById('routineTimelineContainer');
    if (!container) return;

    const data = ROUTINE_DATA[currentRoutineTrack];
    const items = data[currentRoutineRank];

    container.innerHTML = `
      <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-2 sm:gap-3 mb-6 pb-4 border-b border-ink-100">
        <div>
          <span class="text-xs font-bold text-brand-600">${data.title}</span>
          <h4 class="text-base sm:text-lg font-black text-ink-900 mt-0.5 break-keep-all">
            ${currentRoutineRank === 'fresh' ? '🌱 신입 1년 차의 생생한 하루' : '💼 5년 차 대리·과장의 주도적인 하루'}
          </h4>
        </div>
        <span class="text-xs font-bold px-2.5 py-1 rounded-full bg-ink-50 text-ink-700 border border-ink-200 shrink-0 self-start sm:self-auto">
          타임라인 07:00 ~ 18:00
        </span>
      </div>

      <div class="relative pl-6 sm:pl-8 border-l-2 border-brand-200 space-y-6 sm:space-y-7">
        ${items.map((item) => `
          <div class="relative group">
            <!-- 타임라인 불릿 점 -->
            <div class="absolute -left-[31px] sm:-left-[39px] top-1.5 flex h-6 w-6 sm:h-7 sm:w-7 items-center justify-center rounded-full bg-white border-2 border-brand-500 text-xs shadow-xs">
              ${item.icon}
            </div>
            
            <div class="p-3.5 sm:p-4 rounded-2xl bg-ink-50/60 border border-ink-100 hover:border-brand-200 hover:bg-brand-50/20 transition-all">
              <div class="flex flex-wrap items-center gap-2 mb-1">
                <span class="px-2.5 py-1 rounded-md bg-brand-600 text-white font-bold text-xs tracking-wider">
                  ${item.time}
                </span>
                <h5 class="text-xs sm:text-sm font-extrabold text-ink-900">
                  ${item.title}
                </h5>
              </div>
              <p class="text-xs sm:text-[13px] text-ink-600 leading-relaxed mt-1 font-medium">
                ${item.desc}
              </p>
            </div>
          </div>
        `).join('')}
      </div>
    `;
  }

  /* ==================================================================
   * [v8.6 UTILITIES] HTML Escaping & Strict Integer Parsing & Track Dictionary
   * ================================================================== */
  function escapeHtml(str) {
    if (str === undefined || str === null) return '';
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }
  window.escapeHtml = escapeHtml;

  function parseStrictInteger(rawVal) {
    if (rawVal === undefined || rawVal === null) return null;
    const str = String(rawVal).trim();
    if (str === '') return null;
    if (!/^-?\d+$/.test(str)) return null;
    const num = Number(str);
    if (!Number.isInteger(num)) return null;
    return num;
  }
  window.parseStrictInteger = parseStrictInteger;

  const TRACK_NAMES = {
    con: '🏗️ 대형 건설 시공사 (현장·공무)',
    eng: '📐 엔지니어링 설계사 (구조·도로·지반)',
    pub: '🏛️ 주요 SOC 공기업 & 기술직 공무원',
    cm: '👷 감리 · 건설사업관리(CM) & 품질안전',
    pivot: '💡 탈토 피보팅 (스마트건설IT·부동산금융)'
  };
  window.TRACK_NAMES = TRACK_NAMES;

  /* ==================================================================
   * [v4.1 ENGINE] 2. 90일 커리어 맞춤 액션 플래너 데이터 & 로컬스토리지
   * ================================================================== */
  let currentPlannerTrack = (typeof window !== 'undefined' && window.safeStorage) ? (window.safeStorage.getItem('civil_nav_active_planner_track') || 'con') : 'con';
  window.currentPlannerTrack = currentPlannerTrack;

    // [v11.0 STABLE PLANNER DATA] 고유 ID 기반 태스크 스키마
  const PLANNER_DATA = {
    con: {
      id: 'con',
      title: '건설 시공 분야 준비 순서 예시',
      p1: [
        {
          id: 'con_p1_job_req',
          title: '목표 시공사 채용공고 2개 비교하기',
          desc: '주요 종합건설사 신입 채용공고의 필수 자격요건과 가점 자격증 목록을 정리합니다.',
          criteria: '채용공고 2개의 자격요건·가점 비교표(노트 또는 메모 1쪽) 작성',
          example: '작성 틀: [목표 기업] 현대건설, 대우건설 / [필수 자격] 토목기사, 오픽 IM2+ / [우대] 건안기 / [다음 행동] 오픽 시험일 등록',
          altPath: '※ 채용 시즌이 아닐 경우 전년도 공채 공고를 대조하여 필수/우대 조건을 정리하세요.'
        },
        {
          id: 'con_p1_prac_earth',
          title: '기사 실기 토공·기초 10문제 복습하기',
          desc: '토목기사 실기 빈출 문제 중 토공 및 기초공사 단원을 집중 복습합니다.',
          criteria: '토공·기초 핵심 기출 10문제 풀이 및 오답 공식 3개 오답노트 작성',
          example: '작성 틀: [문제] 토량변화율 및 운반토량 계산 / [원인] L, C 계수 적용 혼동 / [해결 공식] Q = q * (60/Cm) * E'
        },
        {
          id: 'con_p1_ncs_role',
          title: '현장 시공·품질 직무설명서 핵심 정리하기',
          desc: 'NCS 또는 기업 직무기술서를 읽고 현장 공사관리·품질관리 주요 역할을 파악합니다.',
          criteria: '공사·공무·품질 직무별 핵심 업무 3가지 요약 메모 작성',
          example: '작성 틀: [공사] 일일 작업지시 및 TBM 주관 / [공무] 기성 청구 및 하도급 계약 관리 / [품질] 시방서 기준 검측 및 품질시험 성적서 관리'
        }
      ],
      p2: [
        {
          id: 'con_p2_calc_five',
          title: '물량산출 핵심 공식 5개 손계산하기',
          desc: '기사 실기 계산·물량산출 파트 핵심 공식을 직접 손계산으로 검산합니다.',
          criteria: '옹벽/암거 물량산출 및 배근표 계산 3문제 손풀이 검산 기록',
          example: '작성 틀: [구조물] 역T형 옹벽 / [계산 항목] 콘크리트 체적, 거푸집 면적, 터파기량 / [검증] 단위길이당 단면적 분할 검산'
        },
        {
          id: 'con_p2_safety_a4',
          title: '현장 안전수칙 및 품질시험 절차 정리하기',
          desc: '공사현장 안전수칙 및 슬럼프·압축강도 시험 절차를 A4 1장에 요약합니다.',
          criteria: '슬럼프/공기량 시험 기준 및 TBM 10대 기본 안전수칙 요약문 1부 작성',
          example: '작성 틀: [시험] 레미콘 슬럼프(기준 80±25mm) / [판정] 콘크리트 타설 전 현장 샘플 채취 후 몰드 제작 / [안전] 추락 방지 안전난간 및 개구부 덮개 점검'
        },
        {
          id: 'con_p2_draw_symbol',
          title: '도면 기초 기호 및 현장 용어 점검하기',
          desc: '단면도, 배근도 기초 기호와 현장 시공 용어 10개를 점검합니다.',
          criteria: '철근 배근도 기호(주철근, 배력철근, 피복두께) 및 현장 용어 10개 카드 정리',
          example: '작성 틀: [도면] D25 @150 (지름 25mm 이형철근을 150mm 간격 배근) / [피복두께] 흙에 접하는 부분 80mm 기준'
        }
      ],
      p3: [
        {
          id: 'con_p3_star_story',
          title: '전공·실습 경험 1건 STAR 정리하기',
          desc: '캡스톤 디자인, 실험실습, 또는 수업 프로젝트 경험을 구조화하여 정리합니다.',
          criteria: '문제-역할-방법-결과-한계 5단계 경험 정리서 1건 작성',
          example: '작성 틀: [상황] 교내 모형교량 하중 경진대회 / [역할] 트러스 접합부 좌굴 해석 담당 / [방법] 트러스 부재비 재산정 / [결과] 처짐 18% 감소 / [한계] 실물 스케일의 온도변형 미반영',
          altPath: '※ 인턴이나 현장실습 경험이 없더라도 학과 전공실험(콘크리트 배합시험, 토질 실습), 캡스톤 설계, 팀 과제를 이 틀로 정리하면 충분히 강력한 스토리가 됩니다.'
        },
        {
          id: 'con_p3_interview_weather',
          title: '현장 돌발상황 면접 1분 답변 준비하기',
          desc: '악천후 타설 중단이나 감리단 지적 등 현장 돌발상황 기출 질문을 대비합니다.',
          criteria: '상황 판단(품질·안전 우선 원칙) 1분 구술 답변 스크립트 작성',
          example: '작성 틀: [상황] 콘크리트 타설 중 갑작스러운 폭우 발생 시 대처 / [핵심 답변] 즉시 타설 중단 및 콜드조인트 방지용 시공이음 설치 후 발주청·감리단 신속 보고'
        },
        {
          id: 'con_p3_apply_draft',
          title: '목표 시공사 입사지원서 초안 작성하기',
          desc: '목표 기업 서류 접수 일정을 확정하고 자기소개서 주요 문항 초안을 작성합니다.',
          criteria: '지원동기 및 직무 역량 포함 자기소개서 초안 1부 완성',
          example: '작성 틀: [문항] 지원동기 및 직무 준비 노력 / [구성] 토목기사+건안기 기반 지식 + 현장 안전의식 + 구체적 시공관리 포부'
        }
      ]
    },
    eng: {
      id: 'eng',
      title: '엔지니어링 설계 분야 준비 순서 예시',
      p1: [
        {
          id: 'eng_p1_job_req',
          title: '상위 종합설계사 채용공고 2개 비교하기',
          desc: '도화, 유신, 한종 등 주요 엔지니어링사 최신 채용공고를 비교합니다.',
          criteria: '부서별 자격요건, 전공 학점 및 포트폴리오 요구사항 비교표 작성',
          example: '작성 틀: [기업] 도화엔지니어링, 유신 / [요건] 토목기사, 학점 3.5+ 선호 / [주요 부서] 구조, 도로, 수자원, 지반 / [우대] 설계 프로그램 활용 경험'
        },
        {
          id: 'eng_p1_core_mechanics',
          title: '취약 역학 단원 서브노트 복습하기',
          desc: '4대 전공 역학(응용·토질·수리·철콘) 중 취약 단원 1개를 정리합니다.',
          criteria: '취약 역학 1개 단원 핵심 공식 및 유도 과정 서브노트 정리',
          example: '작성 틀: [단원] 부정정 구조물 해석(처짐각법/모멘트분배법) / [핵심 공식] 고정단 모멘트 공식 및 처짐각 방정식 / [적용] 단순보와 라멘 구조 변위 산정'
        },
        {
          id: 'eng_p1_process_flow',
          title: '엔지니어링 사업 프로세스 흐름도 정리하기',
          desc: '타당성조사 ➔ 기본설계 ➔ 실시설계로 이어지는 엔지니어링 프로세스를 정리합니다.',
          criteria: '설계 단계별 납품 도서 목록 및 흐름도 1쪽 작성',
          example: '작성 틀: [타당성] 경제성 분석(B/C) / [기본설계] 노선 선정 및 구조물 형식 비교 / [실시설계] 상세도면, 수치계산서, 공사시방서, 내역서 확정'
        }
      ],
      p2: [
        {
          id: 'eng_p2_tool_tutorial',
          title: '설계 프로그램 1개 기본 실습하기',
          desc: '목표 부서와 직결된 설계/해석 도구(AutoCAD 또는 MIDAS) 기초를 실습합니다.',
          criteria: '기본 모델링 또는 2D 도면 작도 실습 1회 수행 및 결과 캡처',
          example: '작성 틀: [선택 도구] AutoCAD 2D / [실습 내용] 옹벽 표준단면도 레이어 분리 및 치수선 배치 작도 / [단축키] L, C, TR, EX, DIM 숙달',
          toolGuide: '※ 여러 툴을 얕게 다루기보다, 목표 부서에서 가장 자주 쓰는 도구 1개(구조: MIDAS / 도로: Civil 3D / 공통: AutoCAD)의 기본 기능에 집중하세요.'
        },
        {
          id: 'eng_p2_capstone_summary',
          title: '설계 프로젝트 결과물 1장 요약하기',
          desc: '캡스톤 프로젝트 또는 학부 설계 과제 결과물을 A4 1장에 압축합니다.',
          criteria: '설계 계산서 및 단면도 포함 결과 요약서 A4 1쪽 작성',
          example: '작성 틀: [과제] 보도교 상부구조 최적 단면 설계 / [해석 프로그램] MIDAS Civil / [결과] 허용응력 대비 강재량 12% 절감 단면 도출',
          altPath: '※ 캡스톤 디자인이 없더라도 학과 철근콘크리트공학 또는 수리학 수업의 설계 과제물(보 단면 설계, 수로 개착 계산)을 요약본으로 재구성하면 훌륭한 포트폴리오가 됩니다.'
        },
        {
          id: 'eng_p2_stable_calc',
          title: '구조물 안정조건 계산 3문제 검산하기',
          desc: '기사 실기 구조물 안정조건(전도·활동·지지력) 문제를 손계산으로 검산합니다.',
          criteria: '안정조건 검토 계산 3문제 손풀이 및 안전율 판정 기록',
          example: '작성 틀: [구조물] 중력식 옹벽 / [외력] 주동토압 합력 및 작용점 / [안전율 검토] 전도(Fs>=2.0), 활동(Fs>=1.5), 지지력(Fs>=3.0) 만족 여부'
        }
      ],
      p3: [
        {
          id: 'eng_p3_portfolio_pdf',
          title: '전공 설계 포트폴리오 PDF 제작하기',
          desc: '개요, 사용 프로그램, 본인 기여도를 담은 3~5페이지 PDF를 만듭니다.',
          criteria: '문제 정의 - 모델링/해석 - 결과 도면 포함 3~5p PDF 초안 완성',
          example: '작성 틀: [1p] 표지 및 기술 스택 / [2p] 프로젝트 개요 및 해석 조건 / [3p] 단면 응력해석 결과 / [4p] 최종 도면 및 자재 내역서 / [5p] 기술적 한계 및 고찰'
        },
        {
          id: 'eng_p3_interview_change',
          title: '설계 조건 변동 대처 면접 답변 준비하기',
          desc: '현장 지반 조건 변동이나 하중 기준 변경 시 엔지니어 대처 방안을 준비합니다.',
          criteria: '설계 기준 준수 및 재검토 프로세스 1분 구술 답변 작성',
          example: '작성 틀: [질문] 시추조사 결과 암반선이 설계보다 깊게 발견되었을 때 대처 / [답변] 기초 형식 재검토(직접기초➔말뚝기초), 지지력 재산정 후 설계변경 심의 보고'
        },
        {
          id: 'eng_p3_apply_draft',
          title: '직무수행계획서 및 지원 서류 완성하기',
          desc: '목표 엔지니어링사 지원 서류 및 직무 역량 기술서를 작성합니다.',
          criteria: '전공 지식과 도구 활용 능력을 구체적으로 서술한 지원서 초안 완성',
          example: '작성 틀: [강점] 역학 이론 기반의 수치해석 툴 응용력 + 꼼꼼한 도면 검토 능력'
        }
      ]
    },
    pub: {
      id: 'pub',
      title: '주요 SOC 공기업 준비 순서 예시',
      p1: [
        {
          id: 'pub_p1_job_req',
          title: '목표 공기업 최신 채용공고 2개 분석하기',
          desc: '알리오(ALIO)에서 도로공사, K-water, 철도공단 등 채용공고를 확인합니다.',
          criteria: '목표 공기업 2곳의 전형 단계, 서류 배수, 필기 과목 대조표 작성',
          example: '작성 틀: [기업] 한국도로공사, 한국수자원공사 / [서류] 토목기사 필수, 토익 700+, 한국사 1급 가점 / [필기] 전공(응용·토질·수리·철콘 등 50문항) + NCS 50문항'
        },
        {
          id: 'pub_p1_bonus_sheet',
          title: '가산점 자격증 인정 기준표 작성하기',
          desc: '토목기사, 한국사능력검정, 컴활, 어학 등 공기업별 가점표를 정리합니다.',
          criteria: '본인 현재 보유 가점 및 취득 필요 가산점 체크리스트 작성',
          example: '작성 틀: [보유 자격] 토목기사(필수), 한국사 1급(+5점), 컴활 1급(+3점) / [합산 점수] 서류 가점 만점 확보 여부 확인'
        },
        {
          id: 'pub_p1_lang_plan',
          title: '공인어학성적 유효기간 점검 및 시험 등록하기',
          desc: '본인의 어학성적 유효기간과 목표 점수 달성 계획을 수립합니다.',
          criteria: '어학 점수 유효기간 점검 및 목표 점수 달성을 위한 시험 접수 완료',
          example: '작성 틀: [현재] 토익 780점 (유효 만료일 확인) / [목표] 토익 850점 또는 스피킹 IH 단기 확보 일정 설정'
        }
      ],
      p2: [
        {
          id: 'pub_p2_major_exam',
          title: '전공필기 최신 기출 1회분 풀고 오답 분석하기',
          desc: '공기업 토목 전공필기 최신 기출문제 1회분을 풀고 취약 단원을 파악합니다.',
          criteria: '전공필기 1회 풀이 채점 및 오답 개념 3개 오답노트 작성',
          example: '작성 틀: [과목] 응용역학(처짐), 토질역학(압밀소요시간) / [오답 분석] 과압밀비(OCR) 계산 시 유효상재압 계산 착오 / [보완 개념] e-log p 곡선 재정리'
        },
        {
          id: 'pub_p2_ncs_mock',
          title: 'NCS 직업기초 모의고사 시간 재고 풀기',
          desc: 'NCS 의사소통, 수리, 문제해결, 자원관리 영역을 실전 시간으로 풉니다.',
          criteria: '시간 배분(문항당 1분 원칙) 훈련 및 영역별 정답률 기록',
          example: '작성 틀: [영역] 수리능력(응용수리, 자료해석) / [소요시간] 50문항 60분 풀이 / [전략] 긴 지문의 복잡한 표 계산은 후순위 배치'
        },
        {
          id: 'pub_p2_infra_desc',
          title: '기사 실기 공공인프라 서술형 10문제 복습하기',
          desc: '기사 실기 문제 중 터널 공법, 연약지반 개량, 교량 유지관리 서술형을 복습합니다.',
          criteria: '공공 인프라 관련 서술형 10문제 키워드 인출 및 모범답안 대조',
          example: '작성 틀: [공법] NATM 터널 록볼트의 기능 3가지 (내압작용, 봉합작용, 보형성작용) 키워드 인출'
        }
      ],
      p3: [
        {
          id: 'pub_p3_formula_note',
          title: '전공필기 빈출 공식 20선 서브노트 암기하기',
          desc: '전공필기 시험 직전까지 반복 암기할 핵심 공식 20개를 서브노트로 만듭니다.',
          criteria: '필수 공식 20개 빈칸 채우기 암기 점검표 완성',
          example: '작성 틀: [수리수문학] 마닝 공식 v = (1/n) * R^(2/3) * I^(1/2) / [철근콘크리트] 균형철근비 및 등가응력블록 깊이 공식'
        },
        {
          id: 'pub_p3_soc_issue',
          title: '최신 SOC 인프라 정책 이슈 1건 분석하기',
          desc: '국토교통 스마트건설, 노후 인프라 유지보수 등 공공 정책 이슈를 분석합니다.',
          criteria: '목표 기관 연계 SOC 시사 이슈 1건 요약 및 면접 견해 작성',
          example: '작성 틀: [이슈] 노후 교량 안전관리와 디지털 트윈 기반 실시간 모니터링 / [견해] 유지보수 예산 효율화 및 안전사고 사전 예방 효과 강조'
        },
        {
          id: 'pub_p3_blind_apply',
          title: '블라인드 직무수행계획서/자기소개서 초안 완성하기',
          desc: '공공기관 블라인드 원칙(출신학교, 가족관계 등 금지)에 맞춰 작성합니다.',
          criteria: 'NCS 직무 역량 중심 자기소개서 및 직무수행계획서 초안 1부 완성',
          example: '작성 틀: [직무수행계획] 신규 도로 시공관리 시 예산 절감 및 철저한 감리 검측을 통한 품질 무결점 달성 전략'
        }
      ]
    },
    cm: {
      id: 'cm',
      title: '감리 · 건설사업관리(CM) 준비 순서 예시',
      p1: [
        {
          id: 'cm_p1_cert_req',
          title: '초급 기술인 요건 및 협회 신고 절차 확인하기',
          desc: '한국건설기술인협회 경력신고 방법과 초급 기술인 수첩 발급 요건을 확인합니다.',
          criteria: '협회 최초 교육 이수 및 경력신고 서류 체크리스트 작성',
          example: '작성 틀: [요건] 토목공학 전공 학사 + 토목기사 자격 취득 ➔ 건설기술인 기본교육 및 전문교육(각 35시간) 이수 ➔ 초급 수첩 발급'
        },
        {
          id: 'cm_p1_major_cm',
          title: '주요 CM사 및 사업관리 기술인 역할 파악하기',
          desc: '도화CM, 한미글로벌 등 사업관리기술인의 주요 검측 및 감독 업무를 파악합니다.',
          criteria: '발주청 대행 검측, 품질·공정·안전 관리 업무 3가지 요약 메모',
          example: '작성 틀: [검측 업무] 콘크리트 타설 전 철근 배근 간격 및 피복두께 검측 / [공정 관리] 시공사 일일 진도율과 실행 공정표 대조'
        },
        {
          id: 'cm_p1_law_quality',
          title: '건진법상 품질관리계획 수립 요건 정리하기',
          desc: '건설기술진흥법상 품질관리계획서 수립 대상과 검측 절차를 정리합니다.',
          criteria: '품질관리계획 수립 대상 공사 규모 및 검측 절차 요약 노트 작성',
          example: '작성 틀: [수립 대상] 총공사비 500억 이상 또는 연면적 3만m2 이상 다중이용건축물 / [절차] 시공사 검측요청서 접수 ➔ 현장 확인 ➔ 시정조치 또는 승인통보'
        }
      ],
      p2: [
        {
          id: 'cm_p2_test_freq',
          title: '현장 품질시험 빈도 및 합격 기준 정리하기',
          desc: '콘크리트 압축강도, 슬럼프, 평판재하시험 등의 시험 빈도를 정리합니다.',
          criteria: '주요 자재 품질시험 빈도 및 불합격 시 조치 기준표 작성',
          example: '작성 틀: [압축강도] 150m3당 1조(3개 공시체) 제작, 28일 강도 시험 / [불합격 조치] 비파괴시험(슈미트해머) 또는 코어 채취 검사 후 재시공 명령'
        },
        {
          id: 'cm_p2_cpm_draw',
          title: '기사 실기 공정관리(CPM) 공정표 직접 작도하기',
          desc: '기사 실기 CPM 네트워크 공정표 작성 예제를 손으로 직접 작도합니다.',
          criteria: '주공정선(CP) 파악 및 여유시간(TF, FF) 계산 손작도 1회 완료',
          example: '작성 틀: [공정표] 결합점 번호 부여 ➔ 소요일수 전진계산(EST, EFT) ➔ 후진계산(LST, LFT) ➔ 여유시간 산정 ➔ CP(굵은선) 표기'
        },
        {
          id: 'cm_p2_shop_drawing',
          title: '시공상세도(Shop Drawing) 검토 기준 메모하기',
          desc: '시공상세도 검토 시 철근 간격, 피복두께, 배관 간섭 등 필수 체크 항목을 정리합니다.',
          criteria: '도면 검토 체크리스트 5개 항목 메모 작성',
          example: '작성 틀: [1] 설계도면과 시공상세도 치수 일치 / [2] 철근 겹침이음 길이 및 정착길이 / [3] 매설물 간섭 배근 / [4] 신축이음 위치 / [5] 콘크리트 타설 구획'
        }
      ],
      p3: [
        {
          id: 'cm_p3_spec_fail_ans',
          title: '시방서 기준 미달 시 조치 방안 구술 준비하기',
          desc: '시공사 자재 불량이나 규격 미달 시 감리원의 시정명령 및 재시공 면접을 대비합니다.',
          criteria: '원칙 준수와 법적 절차에 입각한 1분 구술 답변 작성',
          example: '작성 틀: [상황] 시방서 규격 미달 레미콘 반입 시 / [답변] 즉시 현장 타설 중단 및 반품 처리, 원인 규명 및 재발 방지 대책 수립 전까지 후속 공정 승인 불가 방침 전달'
        },
        {
          id: 'cm_p3_dispute_speech',
          title: '발주처-시공사 조율 상황 모의면접 답변 작성하기',
          desc: '공기 연장 요구나 설계변경 이견 발생 시 중립적이고 객관적인 조율 방안을 준비합니다.',
          criteria: '계약 문서와 객관적 시험 성적서 기반의 3자 조율 스크립트 작성',
          example: '작성 틀: [접근] 감리원은 어느 한쪽의 편이 아닌 설계도서와 계약조건의 독립적 판단관 / [방안] 현장 기록(일지, 시험기록)에 근거한 타당성 보고서 작성'
        },
        {
          id: 'cm_p3_apply_draft',
          title: 'CM 분야 자기소개서 및 기술인 경력서 초안 완성하기',
          desc: 'CM 지원 서류에 시방서 독해력과 공정·품질 관리 역량을 중심으로 서술합니다.',
          criteria: '품질·안전 검측 역량 중심 자기소개서 초안 완성',
          example: '작성 틀: [역량] 토목기사+건재기/건안기 지식 + 시방서 규정 준수 원칙주의 + 유관 기관 조율 의사소통 역량'
        }
      ]
    },
    pivot: {
      id: 'pivot',
      title: '전공 확장 피보팅 (IT·금융·안전) 준비 순서 예시',
      p1: [
        {
          id: 'pivot_p1_job_req',
          title: '관심 피보팅 분야 최신 채용공고 2개 탐색하기',
          desc: '스마트건설 IT/BIM, 건설안전, 부동산PF/개발 등 관심 직무 공고를 확인합니다.',
          criteria: '목표 직군 필수 자격 및 우대 역량 비교 메모 작성',
          example: '작성 틀: [분야] 스마트건설 BIM 코디네이터 / [요건] 토목공학 전공, Revit/Navisworks 활용 능력, 데이터 분석 기초 / [우대] 토목기사'
        },
        {
          id: 'pivot_p1_diff_strength',
          title: '토목 전공 기반 차별화 강점 2가지 도출하기',
          desc: '순수 비전공자 대비 토목 구조/시공 이해를 갖춘 엔지니어로서의 강점을 정의합니다.',
          criteria: '도면 이해력, 현장 시공 프로세스 지식 등 융합 역량 2가지 정의',
          example: '작성 틀: [강점 1] 토목 설계도면 및 지반/구조 메커니즘에 대한 공학적 이해 / [강점 2] 건설 현장 실무 용어와 공정 흐름을 프로그래밍/데이터에 직접 반영 가능한 소통력'
        },
        {
          id: 'pivot_p1_target_notes',
          title: '타깃 직군 준비 로드맵 및 필요 자격 정리하기',
          desc: '목표 분야 진입에 필요한 자격증 및 포트폴리오 준비 로드맵을 작성합니다.',
          criteria: '자격증, 포트폴리오, 직무 지식 준비 3단계 일정표 작성',
          example: '작성 틀: [1단계] 토목기사 완료 / [2단계] Python 데이터 분석 또는 BIM 도구 1개 실습 / [3단계] 토목 도메인 융합 미니 프로젝트 수행'
        }
      ],
      p2: [
        {
          id: 'pivot_p2_core_keywords',
          title: '타깃 분야 실무 도서 또는 공공 보고서 분석하기',
          desc: '스마트건설 로드맵, 국토교통 데이터 보고서 등을 읽고 핵심 키워드를 정리합니다.',
          criteria: '해당 분야 실무 핵심 키워드 5개 추출 및 요약 정리',
          example: '작성 틀: [키워드] 디지털 트윈(Digital Twin), 머신가이던스(MG), 스마트 안전장비, BIM 데이터 연계, 자동화 적산'
        },
        {
          id: 'pivot_p2_project_reframe',
          title: '토목 전공 프로젝트 타깃 관점 재해석하기',
          desc: '학부 역학/설계 과제를 데이터, 안전, 또는 사업성 관점으로 재정리합니다.',
          criteria: '문제 정의 - 데이터 활용 - 기대 효과 포함 1페이지 요약서 작성',
          example: '작성 틀: [과제] 교량 처짐 해석 과제 ➔ [재해석] 센서 데이터 기반 교량 실시간 처짐 예측 알고리즘 설계 관점으로 포장',
          altPath: '※ IT나 금융 전문 프로젝트가 없어도, 학부 역학 과제에서 엑셀 수식 모델링이나 그래프 분석을 한 경험을 "데이터 기반 공학적 의사결정"으로 재정리하면 훌륭한 융합 스토리가 됩니다.'
        },
        {
          id: 'pivot_p2_tool_practice',
          title: '실무 프로그램 1개 기초 실습하기',
          desc: '목표 분야에 필요한 도구(Python 데이터 분석, BIM Revit, 안전관리 시스템 등) 1개를 실습합니다.',
          criteria: '기초 튜토리얼 1회 완주 및 결과물 캡처 기록',
          example: '작성 틀: [도구] Python pandas / [실습] 교량 센서 변위 데이터 CSV 불러오기, 이상치 제거 및 이동평균선 시각화 그래프 생성',
          toolGuide: '※ 여러 도구를 나열하기보다 목표 직무와 직결된 1개 도구(데이터: Python / 설계자동화: Dynamo/Revit / 안전: 위험성평가 툴)의 기본기에 집중하세요.'
        }
      ],
      p3: [
        {
          id: 'pivot_p3_hybrid_cover',
          title: '전공 융합 자기소개서 초안 작성하기',
          desc: '토목 전공 역량과 피보팅 직무 강점을 결합한 자기소개서 초안을 완성합니다.',
          criteria: '토목 도메인 지식 + 신기술 역량 결합 자기소개서 초안 완성',
          example: '작성 틀: [스토리] "토목의 물리적 실체를 이해하는 엔지니어가 디지털 기술로 건설 생산성을 혁신합니다."'
        },
        {
          id: 'pivot_p3_pressure_q',
          title: '"왜 토목 후 전환인가?" 1분 압박 답변 준비하기',
          desc: '면접관의 핵심 의문인 전공 전환 동기에 대해 논리적인 1분 답변을 작성합니다.',
          criteria: '일관된 문제의식과 진로 선택 계기를 담은 1분 답변 스크립트 작성',
          example: '작성 틀: [답변 구조] 학과 공부 중 발견한 비효율성(수작업 적산/지연) ➔ 기술적 해결 갈증 ➔ 해당 직무에서 토목 지식을 발휘할 최적의 교두보임을 역설'
        },
        {
          id: 'pivot_p3_apply_draft',
          title: '융합 포트폴리오 및 이력서 최종 완성하기',
          desc: '프로젝트 요약본과 깃허브/블로그/PDF 링크를 첨부한 이력서를 완성합니다.',
          criteria: '융합 포트폴리오 링크 또는 PDF 최종 검토 및 지원 일정 확정',
          example: '작성 틀: [포트폴리오] 토목 도메인 문제 해결 프로젝트 1~2건 중심 깔끔한 3페이지 이력서 정리'
        }
      ]
    }
  };

  // 하위 호환성을 위해 task.text 접근 시 기본 텍스트 반환 처리
  Object.keys(PLANNER_DATA).forEach(trackKey => {
    const track = PLANNER_DATA[trackKey];
    for (let p = 1; p <= 3; p++) {
      (track['p' + p] || []).forEach(task => {
        if (!task.text) {
          task.text = task.title + (task.desc ? (' - ' + task.desc) : '');
        }
      });
    }
  });

  window.PLANNER_DATA = PLANNER_DATA;

  // 구버전(90일 로드맵) 태스크 제목 매핑 (보관함 표시용)
  const OLD_PLANNER_TITLES = {
    'con_1_0': '목표 대형 시공사(현대, 대우, GS, 삼성 등) 공고 2개를 찾아 필수 자격과 우대사항 3가지를 메모하세요.',
    'con_1_1': '토목기사 실기 핵심 공정표 작성법 및 물량산출(옹벽/암거) 핵심 계산 훈련',
    'con_1_2': '희망 직무(공사 vs 공무) 결정 및 직무별 우대 자격증 목록 정리',
    'con_2_0': '토목기사 최종 합격 및 건설안전기사 필기 단기 집중 대비',
    'con_2_1': '스피킹 어학(오픽 IM2~IH / 토익스피킹 130+) 1개월 단기 확보',
    'con_2_2': 'AutoCAD 도면 독해 및 엑셀 적산(내역서) 기본 함수 실무 연습',
    'con_3_0': '현장실습/캡스톤 기반 갈등해결 및 안전관리 STAR 면접 에피소드 3개 완성',
    'con_3_1': '공채 서류(자소서) 주요 목표 기업 지원 일정 및 마감일 체크리스트 관리',
    'con_3_2': '시공사 단골 상황면접(감리단 대립, 타설 지연 대처) 실전 모의면접',

    'eng_1_0': '도화·유신·건화 등 상위 설계사 2곳의 최근 채용공고를 확인하고 필수 요건을 메모하세요.',
    'eng_1_1': '4대 역학(구조/토질/재료/수리) 핵심 공식 20개를 서브노트에 정리하고 학점을 점검하세요.',
    'eng_1_2': '실속 부서(상하수도, 도로, 수자원) 맞춤형 전략적 지원 계획 수립',
    'eng_2_0': '토목기사 최종 합격 & 전공 필수/우대 자격 취득 완료',
    'eng_2_1': 'MIDAS Civil 또는 GTS NX 프로그램 기본 튜토리얼 1편 직접 실습',
    'eng_2_2': 'AutoCAD / Civil 3D로 선형 및 횡단면도 작도 포트폴리오 기초 마련',
    'eng_3_0': '졸업설계/캡스톤 구조계산서 및 설계도면 10페이지 포트폴리오 PDF 제작',
    'eng_3_1': '국토부 표준시방서 설계기준 허용오차 및 하중조합(한계상태설계법) 숙지',
    'eng_3_2': '설계사 기술면접 대비 4대 역학 핵심 개념 구술 점검',

    'pub_1_0': '알리오(ALIO)에서 도로공사·LH 등 목표 공기업 2곳의 최근 채용공고와 전공 필기 과목을 찾아 메모하세요.',
    'pub_1_1': '목표 공기업 채용요강 확인 후 한국사/컴활 등 인정 가점 자격 취득',
    'pub_1_2': '토익 850+ 또는 오픽 IM3+ 서류 어학 기준선 완성',
    'pub_2_0': '토목기사 취득으로 공기업 서류 기본 가점 요건 확보',
    'pub_2_1': '응용역학·토질역학·수리수문학 3대 전공필기 기출문제집 1회독',
    'pub_2_2': 'NCS 직업기초능력(의사소통, 수리, 문제해결) 모의고사 주 2회 풀이',
    'pub_3_0': '공기업 전공필기 오답노트 정리 및 기출문제 3회독 회독수 극대화',
    'pub_3_1': 'LH, 도로공사, 철도공단 기출 면접 질문 및 공사감독 상황면접 대비',
    'pub_3_2': 'SOC 공공기관 채용 시즌 서류 지원 및 봉투모의고사 실전 훈련',

    'cm_1_0': '한국건설기술인협회 경력관리 제도 및 초급→특급 승급 기준 확인',
    'cm_1_1': '메이저 CM사(도화CM, 한미글로벌, 희림, 건원) 채용 방식 조사',
    'cm_1_2': '국토부 감리업무수행지침서 및 품질관리계획서 기본 개념 정독',
    'cm_2_0': '토목기사 + 건설재료시험기사(건재기) 취득으로 품질 검측 우위 선점',
    'cm_2_1': '콘크리트 압축강도·슬럼프·공기량 시험 실무 프로토콜 숙지',
    'cm_2_2': '건설안전기사 필기 추가 도전으로 안전·품질 양날의 칼 확보',
    'cm_3_0': '시방서 시공오차 불합격 처리 및 시정요구서 작성 실무 면접 준비',
    'cm_3_1': 'PQ 기술인 입찰 가점 구조 분석 및 CM 인턴/신입 공채 지원',
    'cm_3_2': '발주처와 시공사 사이의 갈등 중재 및 협업 사례 면접 답변 정리',

    'pivot_1_0': '희망 피보팅 경로(스마트건설 IT vs 부동산PF 금융 vs 대기업 안전) 확정',
    'pivot_1_1': '도면 독해 공학 백그라운드를 차별화 무기로 삼는 자소서 스토리라인 구상',
    'pivot_1_2': '목표 업계(마이다스IT, 프롭테크, 증권사 PF, 대형사 안전실) 동향 조사',
    'pivot_2_0': '타깃 킬러 자격증 집중: 투자자산운용사(금융) or 산업안전(안전) or Python/BIM',
    'pivot_2_1': 'DART 전자공시 부동산PF 대출 및 스마트건설 프로젝트 사례 분석',
    'pivot_2_2': '비전공·문과 지원자와 차별화되는 공학 융합 포트폴리오 정리',
    'pivot_3_0': '하이브리드 인재 어필 자소서 완성 (공학과 비즈니스를 잇는 번역가)',
    'pivot_3_1': '관련 학회/공모전 출전 또는 인턴십 적극 지원으로 실무 경험 확보',
    'pivot_3_2': '비즈니스 감각과 공학 전문성을 검증하는 임원면접 완벽 대비'
  };

  function getPlannerTask(track, phaseNum, idx) {
    const data = PLANNER_DATA[track];
    if (!data) return null;
    const pList = data['p' + phaseNum];
    if (!pList || !pList[idx]) return null;
    const it = pList[idx];
    if (typeof it === 'string') {
      return { id: track + '_p' + phaseNum + '_' + idx, text: it };
    }
    return it;
  }
  window.getPlannerTask = getPlannerTask;

  // [v11.0 SAFE MIGRATION] 구버전 인덱스 기록 안전 이관 & 불일치 완료 내역 아카이빙
  function migratePlannerTaskStorage() {
    if (typeof safeStorage === 'undefined') return;
    if (safeStorage.getItem('civil_nav_planner_v13_migrated') === 'true') return;

    let legacyArchives = [];
    try {
      const existing = JSON.parse(safeStorage.getItem('civil_nav_legacy_planner_archive') || '[]');
      if (Array.isArray(existing)) legacyArchives = existing;
    } catch (e) {}

    // 의미가 실질적으로 1:1 완벽히 일치하는 5개 항목만 새 고유 ID로 직접 이관
    const semanticMap = {
      'con_1_0': 'con_p1_job_req',
      'con_3_0': 'con_p3_star_story',
      'eng_1_0': 'eng_p1_job_req',
      'pub_1_0': 'pub_p1_job_req',
      'cm_1_0': 'cm_p1_cert_req'
    };

    const tracks = ['con', 'eng', 'pub', 'cm', 'pivot'];
    const trackNames = { con: '시공', eng: '설계', pub: '공기업', cm: '감리/CM', pivot: '피보팅' };

    tracks.forEach(t => {
      for (let p = 1; p <= 3; p++) {
        for (let i = 0; i < 3; i++) {
          const legacyCheckKey = 'civil_nav_plan_' + t + '_' + p + '_' + i;
          const legacyFocusKey = 'civil_nav_focus_' + t + '_' + p + '_' + i;
          const legacyMemoKey = 'civil_nav_memo_' + t + '_' + p + '_' + i;

          const isChecked = safeStorage.getItem(legacyCheckKey) === 'true';
          const isFocus = safeStorage.getItem(legacyFocusKey) === 'true';
          const memoVal = safeStorage.getItem(legacyMemoKey) || '';

          if (isChecked || isFocus || memoVal) {
            const mapKey = t + '_' + p + '_' + i;
            const mappedNewId = semanticMap[mapKey];

            if (mappedNewId) {
              // 이미 사용자가 신규 과제에 직접 저장한 메타데이터가 없는 경우에만 안전 이관
              const currentMetaRaw = safeStorage.getItem('civil_nav_task_meta_' + mappedNewId);
              let isUserDirect = false;
              if (currentMetaRaw) {
                try {
                  const m = JSON.parse(currentMetaRaw);
                  if (m && m.source === 'user') isUserDirect = true;
                } catch(e) {}
              }

              if (!isUserDirect) {
                if (isChecked && !safeStorage.getItem('civil_nav_plan_task_' + mappedNewId)) {
                  safeStorage.setItem('civil_nav_plan_task_' + mappedNewId, 'true');
                }
                if (isFocus && !safeStorage.getItem('civil_nav_focus_task_' + mappedNewId)) {
                  safeStorage.setItem('civil_nav_focus_task_' + mappedNewId, 'true');
                }
                if (memoVal && !safeStorage.getItem('civil_nav_memo_task_' + mappedNewId)) {
                  safeStorage.setItem('civil_nav_memo_task_' + mappedNewId, memoVal);
                }
                safeStorage.setItem('civil_nav_task_meta_' + mappedNewId, JSON.stringify({
                  source: 'migrated',
                  legacyKey: mapKey,
                  migratedAt: new Date().toISOString(),
                  version: 'v13'
                }));
              }
            } else {
              // 의미가 변경된 구버전 태스크는 신규 과제에 손대지 않고 보관함에 원본 안전 보존
              const oldTitle = (typeof OLD_PLANNER_TITLES !== 'undefined' && OLD_PLANNER_TITLES[mapKey])
                ? OLD_PLANNER_TITLES[mapKey]
                : ('[이전 버전 계획 기록] ' + (trackNames[t] || t) + ' Phase ' + p + ' 과제 ' + (i + 1));
              const exists = legacyArchives.some(a => a.track === t && a.phase === p && a.idx === i);
              if (!exists) {
                legacyArchives.push({
                  track: t,
                  trackLabel: trackNames[t] || t,
                  phase: p,
                  idx: i,
                  oldTitle: oldTitle,
                  done: isChecked,
                  memo: memoVal,
                  star: isFocus,
                  legacyKey: mapKey,
                  archivedAt: new Date().toISOString()
                });
              }
            }
          }
        }
      }
    });

    // [v13.0 CRITICAL RULE] 사용자가 직접 작성하거나 완료한 신규 과제 기록은 어떠한 경우에도 일괄 삭제하지 않음!
    if (legacyArchives.length > 0) {
      safeStorage.setItem('civil_nav_legacy_planner_archive', JSON.stringify(legacyArchives));
    }
    safeStorage.setItem('civil_nav_planner_v13_migrated', 'true');
  }
  window.migratePlannerTaskStorage = migratePlannerTaskStorage;

  window.switchPlannerTrack = function(track) {
    currentPlannerTrack = track;
    window.currentPlannerTrack = track;
    safeStorage.setItem('civil_nav_active_planner_track', track);
    ['con', 'eng', 'pub', 'cm', 'pivot'].forEach(t => {
      const btn = document.getElementById('ap-tab-' + t);
      if (btn) {
        if (t === track) {
          btn.className = 'ap-track-btn px-3.5 py-2 rounded-xl text-xs font-bold border transition-all bg-ink-900 text-white border-ink-900 shadow-xs';
        } else {
          btn.className = 'ap-track-btn px-3.5 py-2 rounded-xl text-xs font-bold border transition-all bg-white text-ink-600 border-ink-200 hover:bg-ink-50';
        }
      }
    });
    renderPlannerChecklist();
  };

  // [v13.0 UNIFIED TASK STATE GETTER] 단일 진실 공급원(Single Source of Truth)
  function getPlannerTaskState(arg1, arg2, arg3) {
    let taskId;
    if (arguments.length >= 3) {
      const track = arg1, pIdx = arg2, tIdx = arg3;
      const tObj = (typeof getPlannerTask === 'function') ? getPlannerTask(track, pIdx, tIdx) : null;
      taskId = tObj ? tObj.id : (track + '_p' + pIdx + '_' + tIdx);
    } else {
      taskId = (typeof arg1 === 'object' && arg1 !== null) ? (arg1.id || arg1) : arg1;
    }
    if (!taskId || typeof safeStorage === 'undefined') {
      return { isChecked: false, isFocus: false, memoVal: '' };
    }
    const isChecked = safeStorage.getItem('civil_nav_plan_task_' + taskId) === 'true';
    const isFocus = safeStorage.getItem('civil_nav_focus_task_' + taskId) === 'true';
    const memoVal = safeStorage.getItem('civil_nav_memo_task_' + taskId) || '';
    return { isChecked, isFocus, memoVal };
  }
  window.getPlannerTaskState = getPlannerTaskState;

  function removeMatchingLegacyKeys(taskId) {
    if (typeof PLANNER_DATA === 'undefined') return;
    for (const t of ['con', 'eng', 'pub', 'cm', 'pivot']) {
      const data = PLANNER_DATA[t];
      if (!data) continue;
      for (let p = 1; p <= 3; p++) {
        const list = data['p' + p] || [];
        for (let i = 0; i < list.length; i++) {
          const item = list[i];
          const id = (typeof item === 'object' && item.id) ? item.id : (t + '_p' + p + '_' + i);
          if (id === taskId) {
            safeStorage.removeItem('civil_nav_plan_' + t + '_' + p + '_' + i);
            safeStorage.removeItem('civil_nav_focus_' + t + '_' + p + '_' + i);
            safeStorage.removeItem('civil_nav_memo_' + t + '_' + p + '_' + i);
            return;
          }
        }
      }
    }
  }

  // 고유 ID 기반 체크 핸들러 (하위 호환성: 인덱스 서명 호출도 자동 지원)
  window.setPlannerCheck = function(arg1, arg2, arg3, arg4) {
    let taskId, isChecked;
    if (arguments.length >= 4) {
      const track = arg1, pIdx = arg2, tIdx = arg3;
      isChecked = !!arg4;
      const tObj = getPlannerTask(track, pIdx, tIdx);
      taskId = tObj ? tObj.id : (track + '_p' + pIdx + '_' + tIdx);
    } else {
      taskId = (typeof arg1 === 'object' && arg1 !== null) ? (arg1.id || arg1) : arg1;
      isChecked = !!arg2;
    }
    safeStorage.setItem('civil_nav_plan_task_' + taskId, isChecked ? 'true' : 'false');
    safeStorage.setItem('civil_nav_task_meta_' + taskId, JSON.stringify({
      source: 'user',
      updatedAt: new Date().toISOString(),
      version: 'v13'
    }));
    removeMatchingLegacyKeys(taskId);
    renderPlannerChecklist();
    if (typeof updateHeroResumeStatus === 'function') updateHeroResumeStatus();
  };

  window.togglePlannerCheck = function(arg1, arg2, arg3) {
    let taskId;
    if (arguments.length >= 3) {
      const track = arg1, pIdx = arg2, tIdx = arg3;
      const tObj = getPlannerTask(track, pIdx, tIdx);
      taskId = tObj ? tObj.id : (track + '_p' + pIdx + '_' + tIdx);
    } else {
      taskId = (typeof arg1 === 'object' && arg1 !== null) ? (arg1.id || arg1) : arg1;
    }
    const current = safeStorage.getItem('civil_nav_plan_task_' + taskId) === 'true';
    window.setPlannerCheck(taskId, !current);
  };

  window.resetPlannerChecks = function() {
    if (confirm('현재 진로의 12주 실행 계획 체크 및 메모를 모두 초기화하시겠습니까?')) {
      const data = PLANNER_DATA[currentPlannerTrack];
      if (data) {
        for (let p = 1; p <= 3; p++) {
          (data['p' + p] || []).forEach((t, i) => {
            const taskId = (typeof t === 'object' && t.id) ? t.id : (currentPlannerTrack + '_p' + p + '_' + i);
            safeStorage.removeItem('civil_nav_plan_task_' + taskId);
            safeStorage.removeItem('civil_nav_focus_task_' + taskId);
            safeStorage.removeItem('civil_nav_memo_task_' + taskId);
            safeStorage.removeItem('civil_nav_task_meta_' + taskId);
            safeStorage.removeItem('civil_nav_plan_' + currentPlannerTrack + '_' + p + '_' + i);
            safeStorage.removeItem('civil_nav_focus_' + currentPlannerTrack + '_' + p + '_' + i);
            safeStorage.removeItem('civil_nav_memo_' + currentPlannerTrack + '_' + p + '_' + i);
          });
        }
      }
      renderPlannerChecklist();
      if (typeof updateHeroResumeStatus === 'function') updateHeroResumeStatus();
    }
  };

  function renderPlannerChecklist() {
    // [v10.0 FIX] 손상된 트랙 값 유입 시 안전하게 기본 트랙('con')으로 폴백
    const rawTrack = (typeof window !== 'undefined' && window.safeStorage) ? (window.safeStorage.getItem('civil_nav_active_planner_track') || currentPlannerTrack || 'con') : (currentPlannerTrack || 'con');
    const activeTrack = (rawTrack && typeof PLANNER_DATA !== 'undefined' && PLANNER_DATA[rawTrack]) ? rawTrack : 'con';
    currentPlannerTrack = activeTrack;
    window.currentPlannerTrack = activeTrack;
    if (rawTrack !== activeTrack && typeof window !== 'undefined' && window.safeStorage) {
      window.safeStorage.setItem('civil_nav_active_planner_track', activeTrack);
    }

    ['con', 'eng', 'pub', 'cm', 'pivot'].forEach(t => {
      const btn = document.getElementById('ap-tab-' + t);
      if (btn) {
        if (t === currentPlannerTrack) {
          btn.className = 'ap-track-btn px-3.5 py-2 rounded-xl text-xs font-bold border transition-all bg-ink-900 text-white border-ink-900 shadow-xs';
        } else {
          btn.className = 'ap-track-btn px-3.5 py-2 rounded-xl text-xs font-bold border transition-all bg-white text-ink-600 border-ink-200 hover:bg-ink-50';
        }
      }
    });

    const container = document.getElementById('plannerChecklistContainer');
    const customContainer = document.getElementById('plannerCustomContainer');

    let customItems = [];
    try {
      customItems = JSON.parse(safeStorage.getItem('civil_nav_planner_custom') || '[]');
      customItems = window.cnArr(customItems);
    } catch(e) {
      customItems = [];
    }

    let customChecked = 0;
    const focusItems = [];

    // 맞춤 이번 주 할 일 플랜 렌더링 & 집중 과제(⭐) 연동
    if (customContainer) {
      if (customItems.length === 0) {
        customContainer.classList.add('hidden');
        customContainer.innerHTML = '';
      } else {
        customContainer.classList.remove('hidden');
        customItems.forEach((it, cIdx) => {
          if (it.done) customChecked++;
          if (it.star) {
            focusItems.push({
              taskId: it.id,
              phaseNum: '맞춤',
              idx: cIdx,
              task: (typeof it.text === 'object' && it.text) ? (it.text.text || it.text) : (it.text || '맞춤 과제'),
              isChecked: it.done,
              memoVal: it.tag || '선배 맞춤 추천',
              isCustom: true,
              id: it.id
            });
          }
        });

        customContainer.innerHTML = `
          <div class="p-5 rounded-2xl bg-amber-50/70 border border-amber-200/80 shadow-xs mb-6">
            <div class="flex items-center justify-between gap-3 mb-3 pb-2.5 border-b border-amber-200/60">
              <div class="flex items-center gap-2">
                <span class="flex h-6 w-6 rounded-full bg-amber-500 text-white text-xs font-bold items-center justify-center shrink-0">
                  <i class="fa-solid fa-bullseye text-[10px]"></i>
                </span>
                <h4 class="text-sm font-black text-ink-900">맞춤 마이크로 액션 플랜 (이번 주 할 일)</h4>
              </div>
              <span class="text-xs font-bold text-amber-700 bg-amber-100/80 px-2.5 py-1 rounded-full">
                ${customChecked} / ${customItems.length} 완료
              </span>
            </div>
            <div class="space-y-2.5">
              ${customItems.map((item, idx) => {
                const itemId = String(item.id).replace(/[^a-zA-Z0-9_-]/g, '');
                return `
                  <div class="p-3.5 sm:p-4 rounded-xl transition-all border min-h-[48px] flex items-center justify-between gap-3 ${item.done ? 'bg-white/60 border-amber-200/60 text-ink-400' : 'bg-white border-amber-300 text-ink-900 shadow-xs'}">
                    <label class="flex items-start gap-3 cursor-pointer flex-1 py-0.5">
                      <input type="checkbox" ${item.done ? 'checked' : ''} onchange="toggleCustomPlannerItem('${itemId}')" class="mt-1 w-5 h-5 rounded text-amber-600 focus:ring-amber-500 shrink-0 cursor-pointer">
                      <div>
                        <span class="text-sm sm:text-[14.5px] leading-relaxed font-semibold select-none ${item.done ? 'line-through text-ink-400' : ''}">${escapeHtml(item.text)}</span>
                        <div class="flex items-center gap-2 mt-1">
                          <span class="text-[11px] font-bold text-amber-800 bg-amber-100 px-2 py-0.5 rounded-md">${escapeHtml(item.tag || '선배 추천')}</span>
                          ${item.date ? `<span class="text-[11px] text-ink-400">${escapeHtml(item.date)}</span>` : ''}
                        </div>
                      </div>
                    </label>
                    <div class="flex items-center gap-1 shrink-0">
                      <button type="button" onclick="toggleCustomPlannerStar('${itemId}')" title="${item.star ? '이번 주 할 일 해제' : '이번 주 할 일로 지정'}" class="min-h-[40px] min-w-[40px] flex items-center justify-center p-2 text-base ${item.star ? 'text-amber-500 font-bold' : 'text-ink-300 hover:text-amber-500'} transition cursor-pointer rounded-xl hover:bg-black/5">
                        <i class="${item.star ? 'fa-solid' : 'fa-regular'} fa-star"></i>
                      </button>
                      <button type="button" onclick="deleteCustomPlannerItem('${itemId}')" class="text-xs text-ink-400 hover:text-rose-500 transition p-2 cursor-pointer" title="삭제">
                        <i class="fa-solid fa-trash-can"></i>
                      </button>
                    </div>
                  </div>
                `;
              }).join('')}
            </div>
          </div>
        `;
      }
    }

    const data = PLANNER_DATA[currentPlannerTrack];
    let totalChecked = 0;

    if (container && data) {
      const phases = [
        { num: 1, label: '1단계: 탐색 & 기본 요건 점검', badgeBg: 'bg-emerald-700', list: data.p1 },
        { num: 2, label: '2단계: 경험 정리 & 전공·도구 실습', badgeBg: 'bg-indigo-600', list: data.p2 },
        { num: 3, label: '3단계: 지원 서류 & 실전 면접 준비', badgeBg: 'bg-brand-600', list: data.p3 }
      ];

      container.innerHTML = phases.map(phase => {
        return `
          <div class="bg-white rounded-2xl border border-ink-200/90 p-4 sm:p-5 shadow-2xs flex flex-col justify-between">
            <div>
              <div class="flex items-center gap-2 mb-3 pb-2.5 border-b border-ink-100/70">
                <span class="flex h-5 w-5 rounded-full ${phase.badgeBg} text-white text-xs font-bold items-center justify-center shrink-0">
                  ${phase.num}
                </span>
                <h4 class="text-xs font-black text-ink-900">${phase.label}</h4>
              </div>
              
              <div class="space-y-3.5">
                ${phase.list.map((taskItem, idx) => {
                  const taskId = (typeof taskItem === 'object' && taskItem.id) ? taskItem.id : (currentPlannerTrack + '_p' + phase.num + '_' + idx);
                  const taskTitle = (typeof taskItem === 'object' && taskItem.title) ? taskItem.title : ((typeof taskItem === 'object' && taskItem.text) ? taskItem.text : taskItem);
                  const taskDesc = (typeof taskItem === 'object' && taskItem.desc) ? taskItem.desc : '';
                  const taskCriteria = (typeof taskItem === 'object' && taskItem.criteria) ? taskItem.criteria : '결과물 메모를 남겨 완료하세요';
                  const taskExample = (typeof taskItem === 'object' && taskItem.example) ? taskItem.example : '';
                  const taskAltPath = (typeof taskItem === 'object' && taskItem.altPath) ? taskItem.altPath : '';
                  const taskToolGuide = (typeof taskItem === 'object' && taskItem.toolGuide) ? taskItem.toolGuide : '';

                  const taskState = getPlannerTaskState(taskId);
                  const isChecked = taskState.isChecked;
                  const isFocus = taskState.isFocus;
                  const memoVal = taskState.memoVal;

                  if (isChecked) totalChecked++;
                  if (isFocus) {
                    focusItems.push({ taskId, phaseNum: phase.num, idx, task: taskTitle, isChecked, memoVal, criteria: taskCriteria });
                  }

                  return `
                    <div class="p-3.5 sm:p-4 rounded-2xl transition-all border min-h-[48px] ${isChecked ? 'bg-emerald-50/50 border-emerald-200/80 text-ink-400' : isFocus ? 'bg-amber-50/60 border-amber-300 text-ink-900 shadow-xs' : 'bg-ink-50/50 border-transparent text-ink-800'}">
                      <!-- 1. 과제 제목 + 완료 체크박스 + 이번 주 집중 선택 -->
                      <div class="flex items-start justify-between gap-2.5">
                        <label class="flex items-start gap-2.5 cursor-pointer flex-1 py-0.5">
                          <input type="checkbox" ${isChecked ? 'checked' : ''} onchange="setPlannerCheck('${taskId}', this.checked)" class="mt-0.5 w-5 h-5 rounded text-brand-600 focus:ring-brand-500 shrink-0 cursor-pointer">
                          <div class="flex-1">
                            <span class="text-sm sm:text-[14.5px] leading-snug font-bold select-none block ${isChecked ? 'line-through text-ink-400' : 'text-ink-900'}">${escapeHtml(taskTitle)}</span>
                            ${taskDesc ? `<span class="text-xs text-ink-500 block mt-0.5 leading-relaxed ${isChecked ? 'line-through opacity-60' : ''}">${escapeHtml(taskDesc)}</span>` : ''}
                          </div>
                        </label>
                        <button type="button" onclick="toggleTaskFocus('${taskId}')" title="${isFocus ? '이번 주 할 일 해제' : '이번 주 할 일로 지정'}" class="min-h-[36px] min-w-[36px] px-2 py-1 rounded-xl text-xs font-bold transition shrink-0 flex items-center gap-1 cursor-pointer ${isFocus ? 'bg-amber-100 text-amber-800 border border-amber-300' : 'bg-ink-100/70 hover:bg-amber-50 text-ink-500 hover:text-amber-700'}">
                          <i class="${isFocus ? 'fa-solid' : 'fa-regular'} fa-star text-amber-500"></i>
                          <span class="hidden sm:inline">${isFocus ? '이번 주' : '선택'}</span>
                        </button>
                      </div>

                      <!-- 2. 완료 기준 명시 영역 -->
                      <div class="mt-2.5 px-3 py-1.5 rounded-xl bg-ink-100/70 border border-ink-200/50 text-[11.5px] text-ink-700 flex items-start gap-1.5">
                        <i class="fa-solid fa-clipboard-check text-emerald-600 text-[11px] mt-0.5 shrink-0"></i>
                        <span class="font-medium"><strong class="font-bold text-ink-900">완료 기준:</strong> ${escapeHtml(taskCriteria)}</span>
                      </div>

                      <!-- 3. 하단 액션 버튼군: [📝 메모 토글], [💡 예시 보기] -->
                      <div class="mt-2.5 flex items-center justify-between gap-2 pt-2 border-t border-ink-100/80">
                        <div class="flex items-center gap-1.5">
                          <button type="button" onclick="toggleTaskMemoInput('${taskId}')" class="px-2.5 py-1 rounded-lg text-xs font-semibold text-ink-600 hover:text-brand-600 hover:bg-brand-50 transition flex items-center gap-1 cursor-pointer">
                            <i class="fa-solid fa-pen-to-square text-[10px]"></i>
                            <span>${memoVal ? '📝 메모 수정' : '📝 메모 추가'}</span>
                            ${memoVal ? '<span class="inline-block w-1.5 h-1.5 rounded-full bg-brand-500"></span>' : ''}
                          </button>
                          ${(taskExample || taskAltPath || taskToolGuide) ? `
                            <button type="button" onclick="toggleTaskExample('${taskId}')" class="px-2.5 py-1 rounded-lg text-xs font-semibold text-ink-600 hover:text-amber-600 hover:bg-amber-50 transition flex items-center gap-1 cursor-pointer">
                              <i class="fa-solid fa-lightbulb text-[10px]"></i>
                              <span>💡 예시 보기</span>
                            </button>
                          ` : ''}
                        </div>
                        ${memoVal ? `<span class="text-[11px] text-ink-400 truncate max-w-[140px] sm:max-w-[180px]" title="${escapeHtml(memoVal)}">${escapeHtml(memoVal)}</span>` : ''}
                      </div>

                      <!-- 4. 접이식 메모 입력창 (기본 접힘, 메모가 있거나 토글 시 노출) -->
                      <div id="memo-box-${taskId}" class="${memoVal ? '' : 'hidden'} mt-2.5">
                        <div class="flex items-center gap-1.5">
                          <input type="text" placeholder="📝 수행 근거 또는 링크 메모..." value="${escapeHtml(memoVal)}" onchange="saveTaskMemo('${taskId}', this.value)" onkeydown="if(event.key==='Enter'){saveTaskMemo('${taskId}', this.value);}" class="flex-1 text-xs sm:text-sm px-3 py-2 rounded-xl border border-ink-200 bg-white text-ink-800 placeholder:text-ink-400 focus:ring-2 focus:ring-brand-500 focus:outline-none min-h-[38px]" />
                          <button type="button" onclick="const inp=this.previousElementSibling; if(inp){saveTaskMemo('${taskId}', inp.value);}" class="shrink-0 px-3 py-2 rounded-xl bg-ink-900 hover:bg-brand-600 text-white text-xs font-bold transition cursor-pointer">저장</button>
                        </div>
                      </div>

                      <!-- 5. 접이식 결과물 작성 틀 / 대체 경로 안내 박스 -->
                      ${(taskExample || taskAltPath || taskToolGuide) ? `
                        <div id="example-box-${taskId}" class="hidden mt-2.5 p-3 rounded-xl bg-amber-50/70 border border-amber-200/80 text-[11.5px] text-amber-950 space-y-1.5">
                          ${taskExample ? `
                            <div>
                              <span class="font-bold text-amber-900 block mb-0.5">💡 결과물 작성 예시 틀 (5단계):</span>
                              <p class="text-ink-700 leading-relaxed">${escapeHtml(taskExample)}</p>
                            </div>
                          ` : ''}
                          ${taskAltPath ? `
                            <div class="pt-1.5 border-t border-amber-200/60">
                              <span class="font-bold text-amber-900 block mb-0.5">🔄 캡스톤/인턴 없는 학생 대체 경로:</span>
                              <p class="text-ink-700 leading-relaxed">${escapeHtml(taskAltPath)}</p>
                            </div>
                          ` : ''}
                          ${taskToolGuide ? `
                            <div class="pt-1.5 border-t border-amber-200/60">
                              <span class="font-bold text-amber-900 block mb-0.5">🎯 도구 선택 가이드:</span>
                              <p class="text-ink-700 leading-relaxed">${escapeHtml(taskToolGuide)}</p>
                            </div>
                          ` : ''}
                        </div>
                      ` : ''}

                    </div>
                  `;
                }).join('')}
              </div>
            </div>
          </div>
        `;
      }).join('');
    }

    // [v11.0 NEW] 이전 버전 실행 계획 보관함 렌더링
    renderLegacyArchiveWidget();

    // [v12.0 UI POLISH] 이번 주 집중 과제가 있으면 아코디언 기본 닫힘 (상단 이번 주 할 일 집중), 없으면 기본 열림
    const detailsEl = document.getElementById('plannerRoadmapDetails');
    if (detailsEl) {
      if (!detailsEl.dataset.hasToggleBound) {
        detailsEl.dataset.hasToggleBound = 'true';
        detailsEl.addEventListener('toggle', () => {
          detailsEl.dataset.userInteracted = 'true';
        });
      }
      if (!detailsEl.dataset.userInteracted) {
        const focusCount = getTotalFocusCount();
        if (focusCount > 0) {
          detailsEl.removeAttribute('open');
        } else {
          detailsEl.setAttribute('open', '');
        }
      }
    }

    // 통계 업데이트
    const totalCount = 9;
    const totalTasks = totalCount + customItems.length;
    const totalDone = totalChecked + customChecked;
    const trackPct = Math.round((totalChecked / totalCount) * 100);

    const pctEl = document.getElementById('plannerProgressPct');
    const barEl = document.getElementById('plannerProgressBar');
    if (pctEl) {
      if (customItems.length > 0) {
        pctEl.innerText = `${totalChecked}/${totalCount} 완료 (${trackPct}%) · 맞춤 ${customChecked}/${customItems.length} 완료`;
      } else {
        pctEl.innerText = `${totalChecked}/${totalCount} 완료 (${trackPct}%)`;
      }
    }
    if (barEl) barEl.style.width = trackPct + '%';

    // 이번 주 집중 실행 목표 위젯 렌더링
    renderFocusWidget(getAllFocusItems());
  }
  window.renderPlannerChecklist = renderPlannerChecklist;
  window.renderActionPlanner = renderPlannerChecklist;

  window.addDirectCustomPlannerItem = function() {
    const input = document.getElementById('direct-custom-planner-input');
    if (!input) return;
    const text = (input.value || '').trim();
    if (!text) { input.focus(); if (typeof window.showQuickToast === 'function') window.showQuickToast('추가할 할 일을 먼저 입력하세요.'); return; }
    let customItems = [];
    try {
      customItems = JSON.parse(safeStorage.getItem('civil_nav_planner_custom') || '[]');
      customItems = window.cnArr(customItems);
    } catch(e) {
      customItems = [];
    }
    const autoStar = (typeof getTotalFocusCount === 'function' ? getTotalFocusCount() : 0) < 3;
    const todayStr = new Date().toISOString().slice(0, 10);
    customItems.push({
      id: 'cust_' + Date.now(),
      text: text,
      tag: '직접 등록',
      date: todayStr,
      done: false,
      star: autoStar
    });
    safeStorage.setItem('civil_nav_planner_custom', JSON.stringify(customItems));
    input.value = '';
    renderPlannerChecklist();
    if (typeof updateHeroResumeStatus === 'function') updateHeroResumeStatus();
  };

  window.toggleCustomPlannerItem = function(id) {
    let customItems = [];
    try {
      customItems = JSON.parse(safeStorage.getItem('civil_nav_planner_custom') || '[]');
      customItems = window.cnArr(customItems);
    } catch(e) {
      customItems = [];
    }
    const target = customItems.find(it => String(it.id) === String(id));
    if (target) {
      target.done = !target.done;
      safeStorage.setItem('civil_nav_planner_custom', JSON.stringify(customItems));
      renderPlannerChecklist();
      if (typeof updateHeroResumeStatus === 'function') updateHeroResumeStatus();
    }
  };

  window.deleteCustomPlannerItem = function(id) {
    let customItems = [];
    try {
      customItems = JSON.parse(safeStorage.getItem('civil_nav_planner_custom') || '[]');
      customItems = window.cnArr(customItems);
    } catch(e) {
      customItems = [];
    }
    customItems = customItems.filter(it => String(it.id) !== String(id));
    safeStorage.setItem('civil_nav_planner_custom', JSON.stringify(customItems));
    renderPlannerChecklist();
    if (typeof updateHeroResumeStatus === 'function') updateHeroResumeStatus();
  };

  // [v11.0 NEW] 5대 트랙 및 맞춤 과제 전체에서 선택된 모든 집중 과제 목록 수집

  // [v17.0 UI POLISH] 준비 계획표 메모 입력창 및 예시 보기 토글
  window.toggleTaskMemoInput = function(taskId) {
    const box = document.getElementById('memo-box-' + taskId);
    if (!box) return;
    box.classList.toggle('hidden');
    if (!box.classList.contains('hidden')) {
      const inp = box.querySelector('input');
      if (inp) inp.focus();
    }
  };

  window.toggleTaskExample = function(taskId) {
    const box = document.getElementById('example-box-' + taskId);
    if (!box) return;
    box.classList.toggle('hidden');
  };

  function getAllFocusItems() {
    const items = [];
    const tracks = ['con', 'eng', 'pub', 'cm', 'pivot'];
    const trackNames = {
      con: '시공',
      eng: '설계',
      pub: '공기업',
      cm: '감리/CM',
      pivot: '피보팅'
    };

    // 1. 5개 트랙 표준 집중 과제 순회
    tracks.forEach(t => {
      const data = (typeof PLANNER_DATA !== 'undefined' && PLANNER_DATA[t]) ? PLANNER_DATA[t] : null;
      if (!data) return;
      for (let p = 1; p <= 3; p++) {
        const pList = data['p' + p] || [];
        pList.forEach((taskItem, i) => {
          const taskId = (typeof taskItem === 'object' && taskItem.id) ? taskItem.id : (t + '_p' + p + '_' + i);
          const taskText = (typeof taskItem === 'object' && taskItem.text) ? taskItem.text : taskItem;

          const state = getPlannerTaskState(taskId);
          if (state.isFocus) {
            items.push({
              taskId: taskId,
              track: t,
              trackLabel: trackNames[t] || t,
              phaseNum: p,
              idx: i,
              task: taskText,
              criteria: (typeof taskItem === "object" && taskItem.criteria) ? taskItem.criteria : "",
              isChecked: state.isChecked,
              memoVal: state.memoVal,
              isCustom: false
            });
          }
        });
      }
    });

    // 2. 맞춤 과제 별표(집중) 순회
    try {
      const customItems = JSON.parse((typeof safeStorage !== 'undefined' ? safeStorage.getItem('civil_nav_planner_custom') : '[]') || '[]');
      if (Array.isArray(customItems)) {
        customItems.forEach(it => {
          if (it && it.star) {
            items.push({
              taskId: it.id,
              id: it.id,
              track: 'custom',
              trackLabel: '맞춤',
              phaseNum: '맞춤',
              idx: 0,
              task: (typeof it.text === 'object' && it.text) ? (it.text.text || it.text) : (it.text || '맞춤 과제'),
              isChecked: !!it.done,
              memoVal: it.memo || it.date || '',
              isCustom: true
            });
          }
        });
      }
    } catch(e) {}

    return items;
  }
  window.getAllFocusItems = getAllFocusItems;

  // [v10.1 NEW] 사용자 전체(5개 트랙 + 맞춤 과제 전역) 집중 과제 총 개수 반환
  function getTotalFocusCount(track) {
    return getAllFocusItems().length;
  }
  window.getTotalFocusCount = getTotalFocusCount;

  window.toggleCustomPlannerStar = function(id) {
    let customItems = [];
    try {
      customItems = JSON.parse(safeStorage.getItem('civil_nav_planner_custom') || '[]');
      customItems = window.cnArr(customItems);
    } catch(e) {
      customItems = [];
    }
    const target = customItems.find(it => String(it.id) === String(id));
    if (target) {
      if (!target.star) {
        const total = getTotalFocusCount();
        if (total >= 3) {
          alert('이번 주 집중 과제는 전체 트랙과 맞춤 과제를 통틀어 최대 3개까지 선택할 수 있습니다. 당장 실행할 가장 중요한 3개에 집중해보세요!');
          return;
        }
      }
      target.star = !target.star;
      safeStorage.setItem('civil_nav_planner_custom', JSON.stringify(customItems));
      renderPlannerChecklist();
      if (typeof updateHeroResumeStatus === 'function') updateHeroResumeStatus();
    }
  };

  // 이번 주 집중 실행 목표 위젯 (v11.0)
  function renderFocusWidget(focusItems) {
    const box = document.getElementById('plannerFocusWidget');
    if (!box) return;

    const items = Array.isArray(focusItems) ? focusItems : getAllFocusItems();

    if (items.length === 0) {
      box.className = 'mt-4 p-3.5 rounded-2xl bg-amber-50/70 border border-amber-200/80 text-xs text-amber-900 flex flex-col sm:flex-row sm:items-center justify-between gap-2';
      box.innerHTML = `
        <div class="flex items-center gap-2">
          <span class="text-amber-600 font-black text-sm">⭐</span>
          <span><strong>이번 주 집중 실행 목표 (0/3):</strong> 아래 준비 순서 예시 중 당장 이번 주에 집중할 1~3개 과제의 별표(⭐)를 눌러 등록하세요.</span>
        </div>
        <span class="text-[11px] text-amber-700">과제를 좁힐수록 실천 확률이 크게 올라갑니다.</span>
      `;
      return;
    }

    const isOverLimit = items.length > 3;

    box.className = 'mt-4 p-4 rounded-2xl bg-amber-50 border border-amber-300 text-xs text-ink-900 shadow-xs space-y-3';
    let html = '';

    if (isOverLimit) {
      html += `
        <div class="p-3 sm:p-3.5 rounded-xl bg-amber-100/95 border border-amber-300 text-amber-950 font-bold text-xs sm:text-[13px] flex flex-col sm:flex-row sm:items-center justify-between gap-2 shadow-2xs">
          <div class="flex items-center gap-2">
            <span class="text-base text-amber-600">⚠️</span>
            <span><strong>집중 과제가 ${items.length}개 있습니다. 이번 주에 진행할 3개를 골라주세요.</strong></span>
          </div>
          <span class="text-[11px] text-amber-800 font-medium">별표(⭐)를 눌러 3개로 정리하면 실천 집중도를 극대화할 수 있습니다.</span>
        </div>
      `;
    }

    html += `
      <div class="flex items-center justify-between pb-2 border-b border-amber-200/80">
        <span class="font-extrabold text-sm text-amber-950 flex items-center gap-1.5">
          <i class="fa-solid fa-star text-amber-500"></i>
          <span>이번 주 집중 실행 목표 (${isOverLimit ? `${items.length}개 선택 · 권장 3개` : `${items.length}/3개 선택됨`})</span>
        </span>
        <span class="text-[11px] text-amber-800 font-bold">이번 주 안에 마칠 핵심 과제</span>
      </div>
      <div class="grid grid-cols-1 sm:grid-cols-${Math.min(3, items.length) || 1} gap-2.5">
    `;

    items.forEach(f => {
      const unstarAction = f.isCustom 
        ? `toggleCustomPlannerStar('${String(f.id).replace(/[^a-zA-Z0-9_-]/g, '')}')`
        : `toggleTaskFocus('${f.taskId}')`;

      html += `
        <div class="p-2.5 rounded-xl bg-white border border-amber-200 flex flex-col justify-between shadow-2xs">
          <div>
            <div class="flex items-center justify-between mb-1.5">
              <div class="flex items-center gap-1 text-[10px] text-amber-700 font-bold uppercase">
                <span class="px-1.5 py-0.5 rounded bg-amber-100 text-amber-800">[${f.trackLabel || f.track}] Phase ${f.phaseNum}</span>
                ${f.isChecked ? '<span class="text-emerald-600 font-black">● 완료됨</span>' : '<span class="text-amber-600 font-black">● 진행 중</span>'}
              </div>
              <button type="button" onclick="${unstarAction}" title="집중 과제 해제" class="text-amber-500 hover:text-ink-400 p-1 rounded transition cursor-pointer">
                <i class="fa-solid fa-star text-xs"></i>
              </button>
            </div>
            <p class="font-bold text-xs text-ink-900 ${f.isChecked ? 'line-through text-ink-400' : ''}">${escapeHtml(f.task)}</p>
          </div>
          ${f.criteria ? `<p class="mt-1.5 text-[10.5px] text-ink-600 bg-ink-50 px-2 py-1 rounded truncate">📌 ${escapeHtml(f.criteria)}</p>` : ''}
          ${f.memoVal ? '<p class="mt-1 text-[10.5px] text-brand-700 bg-brand-50/60 px-2 py-1 rounded truncate font-mono">📝 ' + escapeHtml(f.memoVal) + '</p>' : ''}
        </div>
      `;
    });

    html += '</div>';
    box.innerHTML = html;
  }
  window.renderFocusWidget = renderFocusWidget;

  // [v11.0 NEW] 이전 버전 실행 계획 보관함 렌더링
  function renderLegacyArchiveWidget() {
    const box = document.getElementById('plannerLegacyArchiveContainer');
    if (!box) return;

    let archives = [];
    try {
      archives = JSON.parse(safeStorage.getItem('civil_nav_legacy_planner_archive') || '[]');
      archives = window.cnArr(archives);
    } catch(e) {
      archives = [];
    }

    if (archives.length === 0) {
      box.classList.add('hidden');
      box.innerHTML = '';
      return;
    }

    box.classList.remove('hidden');
    box.innerHTML = `
      <details class="p-4 rounded-2xl bg-slate-100 border border-ink-200/80 text-xs text-ink-800 shadow-2xs">
        <summary class="font-bold text-ink-900 cursor-pointer flex items-center justify-between select-none">
          <span class="flex items-center gap-2">
            <i class="fa-solid fa-box-archive text-brand-600"></i>
            <span><strong>이전 버전 실행 계획 보관함</strong> (${archives.length}개 이전 완료 및 메모 기록 보존됨)</span>
          </span>
          <span class="text-[11px] text-ink-500 font-normal">펼치기/접기</span>
        </summary>
        <div class="mt-3.5 space-y-2 pt-2.5 border-t border-ink-200/60">
          <p class="text-[11.5px] text-ink-500 mb-2">과거 90일 계획에서 완료하셨거나 메모를 남겨두셨던 기록입니다. 새로운 12주 실행 계획으로 바뀌면서도 학생분의 이전 학습 성취가 누락되지 않도록 안전하게 보관 중입니다.</p>
          ${archives.map((a, aIdx) => `
            <div class="p-2.5 rounded-xl bg-white border border-ink-200/70 flex items-start justify-between gap-2.5">
              <div>
                <div class="flex items-center gap-1.5 mb-1 text-[10.5px]">
                  <span class="px-1.5 py-0.2 rounded bg-ink-100 text-ink-700 font-bold">[${escapeHtml(a.trackLabel || a.track)}] Phase ${a.phase}</span>
                  ${a.done ? '<span class="text-emerald-600 font-bold">● 완료 기록</span>' : '<span class="text-ink-400">● 미완료</span>'}
                </div>
                <p class="font-medium text-ink-800 text-xs ${a.done ? 'line-through text-ink-400' : ''}">${escapeHtml(a.oldTitle)}</p>
                ${a.memo ? '<p class="mt-1 text-[11px] text-brand-700 font-mono">📝 ' + escapeHtml(a.memo) + '</p>' : ''}
              </div>
            </div>
          `).join('')}
          <div class="text-right pt-2">
            <button type="button" onclick="clearLegacyPlannerArchive()" class="text-[11px] text-ink-400 hover:text-rose-600 underline">보관함 비우기</button>
          </div>
        </div>
      </details>
    `;
  }
  window.renderLegacyArchiveWidget = renderLegacyArchiveWidget;

  window.clearLegacyPlannerArchive = function() {
    if (confirm('이전 버전 계획 보관함을 비우시겠습니까? (현재 12주 실행 계획에는 영향을 주지 않습니다)')) {
      safeStorage.removeItem('civil_nav_legacy_planner_archive');
      renderLegacyArchiveWidget();
    }
  };

  // 집중 과제 별표 토글 (고유 ID 기반 + 하위 호환 인덱스 호출 지원)
  function toggleTaskFocus(arg1, arg2, arg3) {
    let taskId;
    if (arguments.length >= 3) {
      const track = arg1, pIdx = arg2, tIdx = arg3;
      const tObj = getPlannerTask(track, pIdx, tIdx);
      taskId = tObj ? tObj.id : (track + '_p' + pIdx + '_' + tIdx);
    } else {
      taskId = (typeof arg1 === 'object' && arg1 !== null) ? (arg1.id || arg1) : arg1;
    }

    const key = 'civil_nav_focus_task_' + taskId;
    const isFocus = safeStorage.getItem(key) === 'true';

    // 최대 3개 엄격 제한 (전체 트랙 + 맞춤 과제 전역 합산)
    if (!isFocus) {
      const currentFocusCount = getTotalFocusCount();
      if (currentFocusCount >= 3) {
        const currentItems = getAllFocusItems();
        let listText = currentItems.map((it, idx) => (idx + 1) + '. [' + (it.trackLabel || it.track) + '] ' + (typeof it.task === 'object' ? it.task.text : it.task)).join('\n');
        alert('이번 주 집중 실행 목표는 최대 3개까지 선택할 수 있습니다.\n\n[현재 선택된 집중 과제 (' + currentItems.length + '개)]:\n' + listText + '\n\n상단 \'이번 주 집중 실행 목표\' 상자의 별표(⭐)를 눌러 기존 과제를 해제한 후 새 과제를 선택해 주세요.');
        return;
      }
      safeStorage.setItem(key, 'true');
    } else {
      safeStorage.removeItem(key);
    }
    safeStorage.setItem('civil_nav_task_meta_' + taskId, JSON.stringify({
      source: 'user',
      updatedAt: new Date().toISOString(),
      version: 'v13'
    }));
    removeMatchingLegacyKeys(taskId);
    renderPlannerChecklist();
    if (typeof updateHeroResumeStatus === 'function') updateHeroResumeStatus();
  }
  window.toggleTaskFocus = toggleTaskFocus;

  // 메모 저장 (고유 ID 기반 + 하위 호환 인덱스 호출 지원)
  function saveTaskMemo(arg1, arg2, arg3, arg4) {
    let taskId, val;
    if (arguments.length >= 4) {
      const track = arg1, pIdx = arg2, tIdx = arg3;
      val = arg4;
      const tObj = getPlannerTask(track, pIdx, tIdx);
      taskId = tObj ? tObj.id : (track + '_p' + pIdx + '_' + tIdx);
    } else {
      taskId = (typeof arg1 === 'object' && arg1 !== null) ? (arg1.id || arg1) : arg1;
      val = arg2;
    }

    const key = 'civil_nav_memo_task_' + taskId;
    if (val && val.trim()) {
      safeStorage.setItem(key, val.trim());
    } else {
      safeStorage.removeItem(key);
    }
    safeStorage.setItem('civil_nav_task_meta_' + taskId, JSON.stringify({
      source: 'user',
      updatedAt: new Date().toISOString(),
      version: 'v13'
    }));
    removeMatchingLegacyKeys(taskId);
    renderPlannerChecklist();
    if (typeof updateHeroResumeStatus === 'function') updateHeroResumeStatus();
  }
  window.saveTaskMemo = saveTaskMemo;

  // 홈 이어서 하기 상태 업데이트
  // [v8.8 NEW] 4단계 동적 이어서 하기 엔진 (첫 방문 / 열람 기록 / 실습 초안 / 주간 계획)
  // [v13.0 UNIFIED HERO RESOLVER] 홈 화면 상태 안내와 클릭 시 이동 기준의 100% 완전 동기화
  function resolveHeroResumeState() {
    const tracks = ['con', 'eng', 'pub', 'cm', 'pivot'];

    // 1. 활성 집중 과제 탐색 (5대 트랙 + 맞춤 과제 공통 순회)
    const allFocus = (typeof getAllFocusItems === 'function') ? getAllFocusItems() : [];
    const incompleteFocus = allFocus.filter(f => !f.isChecked);
    const completedFocus = allFocus.filter(f => f.isChecked);

    let activeFocusTrack = null;
    let activeFocusTaskText = '';
    let activeFocusTrackName = '';

    if (incompleteFocus.length > 0) {
      const topFocus = incompleteFocus[0];
      activeFocusTrack = topFocus.isCustom ? (safeStorage.getItem('civil_nav_active_planner_track') || 'con') : topFocus.track;
      activeFocusTaskText = (typeof topFocus.task === 'object' && topFocus.task) ? (topFocus.task.text || topFocus.task) : topFocus.task;
      activeFocusTrackName = topFocus.trackLabel || (topFocus.isCustom ? '맞춤 과제' : topFocus.track);
    } else if (allFocus.length > 0) {
      // 모든 집중 과제를 완료한 경우
      const topFocus = allFocus[0];
      activeFocusTrack = topFocus.isCustom ? (safeStorage.getItem('civil_nav_active_planner_track') || 'con') : topFocus.track;
      activeFocusTaskText = (typeof topFocus.task === 'object' && topFocus.task) ? (topFocus.task.text || topFocus.task) : topFocus.task;
      activeFocusTrackName = topFocus.trackLabel || (topFocus.isCustom ? '맞춤 과제' : topFocus.track);
    }

    // 2. 체크된 실행 과제 탐색 (집중 과제가 없을 때 폴백)
    let checkedTrack = null;
    let checkedTrackName = '';
    if (!activeFocusTrack) {
      for (const t of tracks) {
        const data = (typeof PLANNER_DATA !== 'undefined' && PLANNER_DATA[t]) ? PLANNER_DATA[t] : null;
        if (!data) continue;
        for (let p = 1; p <= 3; p++) {
          const pList = data['p' + p] || [];
          for (let i = 0; i < pList.length; i++) {
            const taskItem = pList[i];
            const taskId = (typeof taskItem === 'object' && taskItem.id) ? taskItem.id : (t + '_p' + p + '_' + i);
            const state = (typeof getPlannerTaskState === 'function') ? getPlannerTaskState(taskId) : {
              isChecked: safeStorage.getItem('civil_nav_plan_task_' + taskId) === 'true'
            };
            if (state.isChecked) {
              checkedTrack = t;
              checkedTrackName = (typeof TRACK_NAMES !== 'undefined' && TRACK_NAMES[t]) ? TRACK_NAMES[t].replace(/^[^\s]+\s*/, '').replace(/\s*\([^)]*\)$/, '') : t;
              break;
            }
          }
          if (checkedTrack) break;
        }
        if (checkedTrack) break;
      }

      if (!checkedTrack) {
        try {
          const customItems = JSON.parse(safeStorage.getItem('civil_nav_planner_custom') || '[]');
          if (Array.isArray(customItems) && customItems.some(it => it && it.done)) {
            checkedTrack = safeStorage.getItem('civil_nav_active_planner_track') || 'con';
            checkedTrackName = '맞춤 과제';
          }
        } catch(e) {}
      }
    }

    // 3. (구버전 CPM 초안 정리)
    if (safeStorage.getItem('civil_nav_cpm_draft')) {
      safeStorage.removeItem('civil_nav_cpm_draft');
    }
    if (safeStorage.getItem('civil_nav_last_action') === 'cpm') {
      safeStorage.removeItem('civil_nav_last_action');
    }

    // 4. 최근 열람 페이지
    const lastView = safeStorage.getItem('civil_nav_last_view');
    let lastTitle = safeStorage.getItem('civil_nav_last_view_title');
    if (lastTitle && lastTitle.includes('Civil Navigator')) {
      if (lastView && lastView.startsWith('#/planner')) lastTitle = '내 준비 계획';
      else if (lastView && lastView.startsWith('#/compare')) lastTitle = '진로 탐색 & 4대 비교';
      else if (lastView && lastView.startsWith('#/learn/practical')) lastTitle = '토목기사 실기 연습';
      else if (lastView && lastView.startsWith('#/prep')) lastTitle = '취업 준비 로드맵';
      else lastTitle = '이전 열람 페이지';
    }

    // 상태 결정
    if (activeFocusTrack || checkedTrack) {
      const targetTrack = activeFocusTrack || checkedTrack || safeStorage.getItem('civil_nav_active_planner_track') || 'con';
      let statusHtml = '';
      if (allFocus.length > 0) {
        const doneCount = completedFocus.length;
        const totalCount = allFocus.length;
        const nextIncomplete = incompleteFocus[0];
        const taskNameStr = nextIncomplete ? ((typeof nextIncomplete.task === 'object' && nextIncomplete.task) ? (nextIncomplete.task.text || nextIncomplete.task) : nextIncomplete.task) : '';
        const trackTag = nextIncomplete ? ('[' + (nextIncomplete.trackLabel || activeFocusTrackName) + '] ') : '';
        statusHtml = '<span class="font-extrabold text-amber-900">이번 주 준비 계획</span> · <span class="font-bold text-emerald-700">' + totalCount + '개 중 ' + doneCount + '개 완료</span>' +
          (nextIncomplete ? ('<br><span class="text-ink-700 mt-1 block"><strong>다음 할 일:</strong> ' + escapeHtml(trackTag + taskNameStr) + '</span>') : '<br><span class="text-emerald-700 font-bold mt-1 block">🎉 이번 주 집중 과제를 모두 완료했습니다!</span>');
      } else if (activeFocusTaskText) {
        statusHtml = '<span class="font-bold text-amber-700">[' + escapeHtml(activeFocusTrackName) + ']</span> 이번 주 집중 과제: <span class="font-semibold text-ink-900">' + escapeHtml(activeFocusTaskText) + '</span>';
      } else {
        statusHtml = '<span class="font-bold text-brand-700">[' + escapeHtml(checkedTrackName) + ']</span> 작성 중인 12주 준비 계획이 있습니다.';
      }
      return {
        type: 'planner',
        title: '이어서 하기',
        statusHtml: statusHtml,
        btnLabel: '이번 주 계획 이어하기',
        targetTrack: targetTrack,
        hasCpmDraft: false,
        execute: () => navigateToPlanner(targetTrack)
      };
    } else if (lastView && lastTitle && lastView !== '#/' && lastView !== '#' && lastView !== '' && lastView !== '#/home') {
      const isCpmLastView = lastView.startsWith('#/learn/cpm');
      const resolvedTarget = isCpmLastView ? '#/learn/practical' : lastView;
      const resolvedTitle = isCpmLastView ? '토목기사 실기 연습' : lastTitle;
      return {
        type: 'history',
        title: '이어서 하기',
        statusHtml: '최근 확인한 <strong>' + escapeHtml(resolvedTitle) + '</strong> 페이지로 바로 이동합니다.',
        btnLabel: '최근 본 페이지 이어보기',
        targetTrack: safeStorage.getItem('civil_nav_active_planner_track') || 'con',
        hasCpmDraft: false,
        execute: () => { window.location.hash = resolvedTarget; }
      };
    } else {
      const defaultTrack = safeStorage.getItem('civil_nav_active_planner_track') || 'con';
      return {
        type: 'initial',
        title: '이번 주 계획 시작하기',
        statusHtml: '아직 저장된 학습 기록이 없습니다. 관심 진로를 탐색하고 나만의 주간 목표를 설정해보세요.',
        btnLabel: '이번 주 할 일 정하기',
        targetTrack: defaultTrack,
        hasCpmDraft: false,
        execute: () => navigateToPlanner(defaultTrack)
      };
    }
  }

  function updateHeroResumeStatus() {
    const statusEl = document.getElementById('hero-resume-status');
    const labelEl = document.getElementById('hero-resume-btn-label');
    const titleEl = document.getElementById('hero-resume-card-title');
    if (!statusEl || !labelEl) return;

    const action = resolveHeroResumeState();
    window._currentHeroAction = action;

    if (titleEl) titleEl.innerText = action.title;
    statusEl.innerHTML = action.statusHtml;
    labelEl.innerText = action.btnLabel;

    // (v21: CPM 전용 이어하기 버튼 완전 제거)

    const isReturning = (action.type !== 'initial');
    const quickBanner = document.getElementById('hero-saved-work-banner');
    const firstTimeBanner = document.getElementById('hero-first-time-guide-banner');
    if (quickBanner) quickBanner.classList.toggle('hidden', !isReturning);
    if (firstTimeBanner) firstTimeBanner.classList.toggle('hidden', isReturning);
  }
  window.updateHeroResumeStatus = updateHeroResumeStatus;
  window.resolveHeroResumeState = resolveHeroResumeState;

  // [v13.0] 계획표로 직접 이동하는 공통 헬퍼
  function navigateToPlanner(track) {
    const targetTrack = track || safeStorage.getItem('civil_nav_active_planner_track') || 'con';
    if (typeof switchPlannerTrack === 'function') {
      switchPlannerTrack(targetTrack);
    }
    const targetHash = '#/careers/paths#action-planner';
    if (window.location.hash === targetHash) {
      if (typeof scrollToSubSection === 'function') {
        scrollToSubSection('action-planner', 'auto');
      } else {
        const el = document.getElementById('action-planner');
        if (el) el.scrollIntoView({ behavior: 'smooth' });
      }
    } else {
      window.location.hash = targetHash;
    }
  }

  // [v13.0] 홈 히어로 카드 버튼은 화면에 표시된 상태와 100% 일치하게 동작
  function resumeLastActivity() {
    const action = resolveHeroResumeState();
    if (action && typeof action.execute === 'function') {
      action.execute();
    } else {
      navigateToPlanner();
    }
  }
  window.resumeLastActivity = resumeLastActivity;

  // [v13.0] '이번 주 준비 계획 열기' 버튼도 동일한 단일 진실 소스를 사용
  function resumeLastPlanner() {
    const action = resolveHeroResumeState();
    const track = (action && action.targetTrack) ? action.targetTrack : (safeStorage.getItem('civil_nav_active_planner_track') || 'con');
    navigateToPlanner(track);
  }
  window.resumeLastPlanner = resumeLastPlanner;

  // (v21: resumeCpmDraft removed)
  window.resumeCpmDraft = function() {};

  // 모달 포커스 복원을 위한 전역 변수
  window._lastActiveElement = null;

  // 상담용 요약본 모달 열기
  function openConsultationModal() {
    window._lastActiveElement = document.activeElement;
    const modal = document.getElementById('consultation-modal');
    const area = document.getElementById('consultation-print-area');
    if (!modal || !area) return;

    document.body.classList.add('consultation-print-mode');

    const tName = TRACK_NAMES[currentPlannerTrack] || currentPlannerTrack;
    const data = PLANNER_DATA[currentPlannerTrack];

    let totalChecked = 0;
    const focusItems = [];
    const allTaskDetails = [];

    for (let p = 1; p <= 3; p++) {
      const list = data['p' + p] || [];
      list.forEach((taskItem, i) => {
        const taskId = (typeof taskItem === 'object' && taskItem.id) ? taskItem.id : (currentPlannerTrack + '_p' + p + '_' + i);
        const taskText = (typeof taskItem === 'object' && taskItem.text) ? taskItem.text : taskItem;

        const state = (typeof getPlannerTaskState === 'function') ? getPlannerTaskState(taskId) : {
          isChecked: safeStorage.getItem('civil_nav_plan_task_' + taskId) === 'true',
          isFocus: safeStorage.getItem('civil_nav_focus_task_' + taskId) === 'true',
          memoVal: safeStorage.getItem('civil_nav_memo_task_' + taskId) || ''
        };

        const isChecked = state.isChecked;
        const isFocus = state.isFocus;
        const memoVal = state.memoVal;

        if (isChecked) totalChecked++;
        if (isFocus) focusItems.push({ phase: p, task: taskText, isChecked, memoVal });
        allTaskDetails.push({ phase: p, task: taskText, isChecked, memoVal });
      });
    }

    // [v9.5 NEW] 학생 개별 등록 맞춤 과제(civil_nav_planner_custom) 100% 통합
    let customList = [];
    try {
      customList = JSON.parse(safeStorage.getItem('civil_nav_planner_custom') || '[]');
      customList = window.cnArr(customList);
    } catch(e) {
      customList = [];
    }

    let customDone = 0;
    customList.forEach(c => {
      const isChecked = !!c.done;
      if (isChecked) customDone++;
      if (c.star) {
        focusItems.push({
          phase: '맞춤',
          task: (typeof c.text === 'object' && c.text) ? (c.text.text || c.text) : (c.text || '맞춤 과제'),
          isChecked: isChecked,
          memoVal: c.memo || (c.source ? `[${c.source}]` : ''),
          isCustom: true
        });
      }
    });

    const regTotal = 9;
    const regDone = totalChecked;
    const allTotalTasks = regTotal + customList.length;
    const allTotalDone = regDone + customDone;
    const pct = allTotalTasks > 0 ? Math.round((allTotalDone / allTotalTasks) * 100) : 0;

    let html = `
      <div class="p-4 rounded-2xl bg-ink-50 border border-ink-200 space-y-2">
        <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-1 border-b border-ink-200 pb-2">
          <span class="font-extrabold text-sm text-ink-900">${escapeHtml(tName)}</span>
          <span class="font-black text-brand-600 text-sm">달성률: ${pct}% (${allTotalDone}/${allTotalTasks}개 완료${customList.length > 0 ? ` · 맞춤 ${customDone}/${customList.length}` : ''})</span>
        </div>

      </div>

      <!-- 이번 주 집중 목표 -->
      <div class="p-4 rounded-2xl bg-amber-50/80 border border-amber-200 space-y-2">
        <h4 class="font-black text-xs sm:text-sm text-amber-950 flex items-center gap-1.5">
          <i class="fa-solid fa-star text-amber-500"></i>
          <span>이번 주 할 일 (${focusItems.length}개 선정)</span>
        </h4>
        ${focusItems.length === 0 ? '<p class="text-xs text-amber-800">지정된 이번 주 집중 과제가 없습니다. 플래너에서 별(⭐) 아이콘을 눌러 지정하세요.</p>' : ''}
        <ul class="space-y-1.5">
          ${focusItems.map(f => `
            <li class="p-2 rounded-xl bg-white border border-amber-200 flex flex-col gap-1">
              <div class="flex items-center gap-2">
                <span class="text-[10px] font-bold px-1.5 py-0.2 rounded ${f.isChecked ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-100 text-amber-800'}">
                  ${f.isChecked ? '완료' : '진행 중'}
                </span>
                <span class="font-bold text-xs text-ink-900 ${f.isChecked ? 'line-through text-ink-400' : ''}">${escapeHtml(f.task)}</span>
              </div>
              ${f.memoVal ? '<p class="text-[11px] text-brand-700 font-mono pl-2 border-l-2 border-brand-300">메모: ' + escapeHtml(f.memoVal) + '</p>' : ''}
            </li>
          `).join('')}
        </ul>
      </div>

      <!-- 전체 12주 실행 계획 단계별 진행 현황 -->
      <div class="space-y-2">
        <h4 class="font-extrabold text-xs text-ink-700">전체 12주 실행 계획 단계별 진행 현황</h4>
        <div class="space-y-1.5">
          ${allTaskDetails.map(item => `
            <div class="p-2 rounded-xl border border-ink-100 bg-white flex items-start justify-between gap-2 text-xs">
              <div class="flex items-start gap-2 flex-1">
                <span class="${item.isChecked ? 'text-emerald-600 font-black' : 'text-ink-300'} font-mono text-sm">
                  ${item.isChecked ? '☑' : '☐'}
                </span>
                <div>
                  <span class="${item.isChecked ? 'line-through text-ink-400 font-medium' : 'font-bold text-ink-800'}">${escapeHtml(item.task)}</span>
                  ${item.memoVal ? '<p class="text-[11px] text-brand-600 font-mono mt-0.5">↳ ' + escapeHtml(item.memoVal) + '</p>' : ''}
                </div>
              </div>
              <span class="text-[10px] text-ink-400 font-mono">Phase ${item.phase}</span>
            </div>
          `).join('')}
        </div>
      </div>

      ${customList.length > 0 ? `
      <!-- [v9.5 NEW] 학생 개별 등록 맞춤 과제 상세 내역 -->
      <div class="space-y-2">
        <h4 class="font-extrabold text-xs text-indigo-700 flex items-center gap-1.5">
          <i class="fa-solid fa-list-check text-indigo-500"></i>
          <span>학생 개별 등록 맞춤 과제 (${customList.length}개)</span>
        </h4>
        <div class="space-y-1.5">
          ${customList.map(item => `
            <div class="p-2 rounded-xl border border-indigo-100 bg-indigo-50/30 flex items-start justify-between gap-2 text-xs">
              <div class="flex items-start gap-2 flex-1">
                <span class="${item.done ? 'text-emerald-600 font-black' : 'text-ink-300'} font-mono text-sm">
                  ${item.done ? '☑' : '☐'}
                </span>
                <div>
                  <span class="${item.done ? 'line-through text-ink-400 font-medium' : 'font-bold text-ink-800'}">${escapeHtml(item.text)}</span>
                  ${item.source ? '<span class="ml-1 text-[10px] px-1.5 py-0.5 rounded bg-indigo-50 text-indigo-700 border border-indigo-200">' + escapeHtml(item.source) + '</span>' : ''}
                  ${item.memo ? '<p class="text-[11px] text-brand-600 font-mono mt-0.5">↳ ' + escapeHtml(item.memo) + '</p>' : ''}
                </div>
              </div>
              <span class="text-[10px] text-indigo-600 font-semibold">${item.star ? '⭐ 집중' : '맞춤'}</span>
            </div>
          `).join('')}
        </div>
      </div>
      ` : ''}
    `;

    area.innerHTML = html;
    modal.classList.remove('hidden');
    document.body.style.overflow = 'hidden';
    if (typeof window.pushActiveModal === 'function') {
      window.pushActiveModal('consultation-modal', closeConsultationModal);
    }
    setTimeout(() => {
      const closeBtn = modal.querySelector('button[onclick="closeConsultationModal()"]');
      if (closeBtn) closeBtn.focus();
    }, 50);
  }
  window.openConsultationModal = openConsultationModal;

  function closeConsultationModal() {
    const modal = document.getElementById('consultation-modal');
    if (modal) {
      modal.classList.add('hidden');
      if (typeof window.removeActiveModal === 'function') {
        window.removeActiveModal('consultation-modal');
      }
      if (!window._activeModalStack || window._activeModalStack.length === 0) {
        document.body.style.overflow = '';
      }
      document.body.classList.remove('consultation-print-mode');
    }
    if (window._lastActiveElement && typeof window._lastActiveElement.focus === 'function') {
      try { window._lastActiveElement.focus(); } catch (_) {}
    }
  }
  window.closeConsultationModal = closeConsultationModal;

  function copyConsultationSummary() {
    const area = document.getElementById('consultation-print-area');
    if (!area) return;
    const text = area.innerText;

    function markConsultationSuccess() {
      const btnText = document.getElementById('copy-summary-btn-text');
      if (btnText) {
        btnText.innerText = '복사 완료! (상담창에 붙여넣기)';
        setTimeout(() => { btnText.innerText = '텍스트 클립보드 복사'; }, 2500);
      }
    }

    if (typeof navigator !== 'undefined' && navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(markConsultationSuccess).catch(err => {
        if (typeof copyTextFallback === 'function' && copyTextFallback(text)) {
          markConsultationSuccess();
        } else {
          alert('복사 권한 오류가 발생했습니다. 내용을 직접 드래그하여 복사해주세요.');
        }
      });
    } else if (typeof copyTextFallback === 'function' && copyTextFallback(text)) {
      markConsultationSuccess();
    } else {
      alert('복사 기능을 지원하지 않는 환경입니다. 내용을 직접 드래그하여 복사해주세요.');
    }
  }
  window.copyConsultationSummary = copyConsultationSummary;

  function printConsultationSummary() {
    document.body.classList.add('consultation-print-mode');
    window.print();
  }
  window.printConsultationSummary = printConsultationSummary;

  /* Consultation & Quiz ESC handled via window._activeModalStack */


  // 초기 로드 시 렌더링 호출 등록
  window.addEventListener('DOMContentLoaded', function() {
    if (typeof renderRoutineTimeline === 'function') renderRoutineTimeline();
    if (typeof renderPlannerChecklist === 'function') renderPlannerChecklist();
    if (typeof updateHeroResumeStatus === 'function') updateHeroResumeStatus();
  });

})();


  /* ==================================================================
   * 평생 토목 엔지니어 가이드: 실무 공무 vs 디지털 도구 탭 스위처 (REFACTORED OPTION 1)
   * ================================================================== */
  window.switchLifelongTab = function(tabName) {
    const btnFlow = document.getElementById('btn-lifelong-flow');
    const btnTools = document.getElementById('btn-lifelong-tools');
    const panelFlow = document.getElementById('panel-lifelong-flow');
    const panelTools = document.getElementById('panel-lifelong-tools');

    if (!btnFlow || !btnTools || !panelFlow || !panelTools) return;

    if (tabName === 'flow') {
      btnFlow.className = 'px-3.5 sm:px-5 py-2 sm:py-2.5 rounded-xl sm:rounded-xl text-xs sm:text-sm font-extrabold transition-all duration-200 bg-ink-900 text-white shadow-soft scale-[1.02] flex items-center gap-1.5';
      btnTools.className = 'px-3.5 sm:px-5 py-2 sm:py-2.5 rounded-xl sm:rounded-xl text-xs sm:text-sm font-extrabold transition-all duration-200 bg-transparent hover:bg-white/60 text-ink-600 flex items-center gap-1.5';
      panelFlow.classList.remove('hidden');
      panelTools.classList.add('hidden');
    } else {
      btnTools.className = 'px-3.5 sm:px-5 py-2 sm:py-2.5 rounded-xl sm:rounded-xl text-xs sm:text-sm font-extrabold transition-all duration-200 bg-ink-900 text-white shadow-soft scale-[1.02] flex items-center gap-1.5';
      btnFlow.className = 'px-3.5 sm:px-5 py-2 sm:py-2.5 rounded-xl sm:rounded-xl text-xs sm:text-sm font-extrabold transition-all duration-200 bg-transparent hover:bg-white/60 text-ink-600 flex items-center gap-1.5';
      panelTools.classList.remove('hidden');
      panelFlow.classList.add('hidden');
    }
  };


  window.copyStarterKitTemplate = function() {
    const isWeb = typeof window !== 'undefined' && window.location && window.location.href && !window.location.href.startsWith('file:');
    const urlStr = isWeb ? window.location.href : 'Civil Navigator (토목공학과 학부생을 위한 진로 가이드맵)';
    const tpl = `[구조설계 실습 1쪽 과제] 비균열 선형탄성 보의 반력·모멘트·처짐 계산서
출처: Civil Navigator | 제작: 이석호 | 원문 주소: ${urlStr}
작성자: [            ]  /  일자: [            ]

1. 제공 설계 조건 및 참고 설계기준
- 실무 확장 시 참고할 설계기준: KDS 14 20 30 콘크리트구조 사용성 설계기준 (조항: 4.2 처짐 검토)
- 경간 (L): 6.0 m (단순지지)
- 설계 등분포하중 (w): 20.0 kN/m (보 자중을 포함한 사용하중 가정, 비교 계산 시 동일 유지)
- 단면 제원 (b x h): 300 mm x 500 mm
- 콘크리트 탄성계수 (Ec): 25,000 MPa (2.5 x 10^7 kN/m^2)
- 본 연습에서 가정한 비교 기준값: L / 250 = 24.0 mm (※ KDS 실무 허용처짐과 구분되는 학습용 비교 가정치)

2. 계산 과정 (직접 계산하여 빈칸을 채우세요)
(1) 단면 2차 모멘트 (I):
    I = bh^3 / 12 = [                    ] m^4 (= [                    ] mm^4)
(2) 지점 반력 및 최대 전단력 (V_max):
    R_A = R_B = V_max = wL / 2 = [                    ] kN
(3) 중앙부 최대 휨모멘트 (M_max):
    M_max = wL^2 / 8 = [                    ] kN·m
(4) 중앙부 최대 탄성 처짐 (delta_max):
    delta_max = 5wL^4 / (384 * Ec * I) = [                    ] mm

(5) [개념 이해 점검 추가 과제] 보의 높이를 500 mm에서 600 mm로 변경할 경우:
    - 변경된 단면 2차 모멘트 (I_600): [                    ] m^4
    - 변경된 최대 탄성 처짐 (delta_600): [                    ] mm
    - 처짐 변화율 및 단면 높이(h)와 처짐 간의 관계 설명:
      [                                                              ]

3. 결과 비교 및 공학적 고찰 (해석과 설계의 차이)
- 계산된 탄성 처짐과 가정된 비교 기준값(24.0 mm) 대조:
  [                                                              ]
- [본 계산으로 확인한 것] 비균열 선형탄성 보의 부재력 및 순간 탄성 처짐:
  [                                                              ]
- [실무 RC 설계 시 추가 확인해야 할 것] 휨 균열(I_e), 크리프·건조수축 장기처짐, 철근 배근(A_s):
  [                                                              ]

--------------------------------------------------
출처: Civil Navigator | 제작: 이석호
원문 주소: ${urlStr}
※ 개인 학습을 위한 활용과 원문 링크 공유를 환영합니다.
--------------------------------------------------`;

    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(tpl).then(() => {
        alert('📋 1쪽 실습 빈칸 양식이 클립보드에 복사되었습니다!\n한글, 워드 또는 노션에 붙여넣어 직접 계산을 채워보세요.');
      }).catch(() => (window.fallbackCopy ? window.fallbackCopy(tpl) : fallbackCopy(tpl)));
    } else {
      if (window.fallbackCopy) window.fallbackCopy(tpl);
      else fallbackCopy(tpl);
    }
  };

  // =========================================================================
  // [v8.0 CIVIL PE PLANNER JAVASCRIPT ENGINE]
  // =========================================================================
  function sanitizePeScore(val) {
    if (isNaN(val)) return 0;
    return Math.max(0, Math.min(100, Math.round(val)));
  }

  function calculateCivilPePlan() {
    // 0~100점 입력값 엄격 보정 (음수, 소수점, 100점 초과 방지)
    var rawValues = ['pe-sub1', 'pe-sub2', 'pe-sub3', 'pe-sub4', 'pe-sub5', 'pe-sub6'].map(function(id) {
      var el = document.getElementById(id);
      if (el && el.value !== '') {
        var raw = parseFloat(el.value);
        var clamped = sanitizePeScore(raw);
        if (isNaN(raw) || raw !== clamped) {
          el.value = clamped;
        }
      }
      return (el && el.value !== undefined && el.value !== null) ? String(el.value).trim() : '';
    });

    var emptyCount = rawValues.filter(function(v) { return v === ''; }).length;

    var totalAvgEl = document.getElementById('pe-total-avg');
    var cutoffStatusEl = document.getElementById('pe-cutoff-status');
    var verdictBadgeEl = document.getElementById('pe-verdict-badge');
    var roadmapBox = document.getElementById('pe-roadmap-box');

    // [v10.0 NEW] 전체 미입력 상태 분기
    if (emptyCount === 6) {
      if (totalAvgEl) totalAvgEl.textContent = '- 점 / - 점';
      if (cutoffStatusEl) {
        cutoffStatusEl.innerHTML = '<span class="text-ink-500 font-bold">과목별 모의 점수를 입력하면 실시간으로 과락 여부와 합격선을 진단합니다.</span>';
      }
      if (verdictBadgeEl) {
        verdictBadgeEl.className = 'px-4 py-2 rounded-xl bg-ink-100 text-ink-600 font-extrabold text-sm';
        verdictBadgeEl.textContent = '모의 점수를 입력해 주세요 (과목당 0~100점)';
      }
      if (roadmapBox) {
        roadmapBox.innerHTML = '<div class="p-4 rounded-xl bg-ink-50 border border-ink-100 text-center text-xs text-ink-500 font-medium">위 6과목의 점수를 입력하시면 취약 과목 분석과 맞춤 학습 로드맵이 제공됩니다.</div>';
      }
      return;
    }

    // [v10.0 NEW] 일부 과목 미입력 상태 분기
    if (emptyCount > 0) {
      if (totalAvgEl) totalAvgEl.textContent = (6 - emptyCount) + '과목 입력됨';
      if (cutoffStatusEl) {
        cutoffStatusEl.innerHTML = '<span class="text-amber-700 font-bold">⚠️ 미입력된 과목이 ' + emptyCount + '개 있습니다. 모든 과목 점수를 입력해주세요.</span>';
      }
      if (verdictBadgeEl) {
        verdictBadgeEl.className = 'px-4 py-2 rounded-xl bg-amber-500 text-white font-extrabold text-sm shadow-xs';
        verdictBadgeEl.textContent = '6과목 점수를 모두 입력해 주세요 (' + (6 - emptyCount) + '/6 입력됨)';
      }
      if (roadmapBox) {
        roadmapBox.innerHTML = '<div class="p-4 rounded-xl bg-amber-50 border border-amber-200 text-center text-xs text-amber-800 font-medium">남은 ' + emptyCount + '개 과목의 점수를 마저 입력하시면 종합 진단 결과가 표시됩니다.</div>';
      }
      return;
    }

    var s1 = sanitizePeScore(parseFloat(document.getElementById('pe-sub1')?.value) || 0);
    var s2 = sanitizePeScore(parseFloat(document.getElementById('pe-sub2')?.value) || 0);
    var s3 = sanitizePeScore(parseFloat(document.getElementById('pe-sub3')?.value) || 0);
    var s4 = sanitizePeScore(parseFloat(document.getElementById('pe-sub4')?.value) || 0);
    var s5 = sanitizePeScore(parseFloat(document.getElementById('pe-sub5')?.value) || 0);
    var s6 = sanitizePeScore(parseFloat(document.getElementById('pe-sub6')?.value) || 0);

    var scores = [
      { name: '응용역학', score: s1, keyTip: '단순보·켄틸레버 반력/SFD/BMD 3대 기본형 + 처짐 공식 5개 암기 + 모멘트분배법 2주 집중' },
      { name: '측량학', score: s2, keyTip: '수준측량 오차조정 + 트래버스 폐합비 + GPS/사진측량 공식 1주 집중' },
      { name: '수리학·수문학', score: s3, keyTip: '정수역학 전수압 + 베르누이 방정식 + 달시 마찰손실 + 합리식 유출량 2주 집중' },
      { name: '철근콘크리트·강구조', score: s4, keyTip: '등가응력블록 a + 설계휨강도 phi*Mn + 전단철근 간격 s + 처짐균열 2주 집중' },
      { name: '토질및기초', score: s5, keyTip: '삼상도 기본관계식 + 흙의 투수계수/유선망 + 1차 압밀침하량 Sc + 랭킨 토압 2주 집중' },
      { name: '상하수도공학', score: s6, keyTip: '계획급수량 산정 + 침전지 체류시간/표면부하율 + 하수관로 마닝유속 공식 1주 암기' }
    ];

    var total = s1 + s2 + s3 + s4 + s5 + s6;
    var avg = (total / 6).toFixed(1);

    var failedSubjects = scores.filter(function(item) { return item.score < 40; });
    var isCutoffFailed = failedSubjects.length > 0;
    var isPassed = (!isCutoffFailed) && (parseFloat(avg) >= 60.0);

    // Update Summary Box
    var totalAvgEl = document.getElementById('pe-total-avg');
    if (totalAvgEl) totalAvgEl.textContent = total + '점 / ' + avg + '점';

    var cutoffStatusEl = document.getElementById('pe-cutoff-status');
    var verdictBadgeEl = document.getElementById('pe-verdict-badge');

    if (cutoffStatusEl && verdictBadgeEl) {
      if (isCutoffFailed) {
        var failedNames = failedSubjects.map(function(item) { return item.name + '(' + item.score + '점)'; }).join(', ');
        cutoffStatusEl.innerHTML = '<span class="text-rose-600 font-extrabold">⚠️ 과락 발생 (' + failedNames + ')</span>';
        verdictBadgeEl.className = 'px-4 py-2 rounded-xl bg-rose-600 text-white font-extrabold text-sm shadow-xs';
        verdictBadgeEl.textContent = '❌ 과락으로 불합격 판정';
      } else {
        cutoffStatusEl.innerHTML = '<span class="text-emerald-700 font-extrabold">✅ 전 과목 기준 통과 (과락 없음)</span>';
        if (parseFloat(avg) >= 60.0) {
          var hasBorderline = scores.some(function(item) { return item.score >= 40 && item.score <= 49; });
          var isComfortable = (!hasBorderline) && (parseFloat(avg) >= 65.0) && scores.every(function(item) { return item.score >= 50; });
          if (isComfortable) {
            verdictBadgeEl.className = 'px-4 py-2 rounded-xl bg-emerald-600 text-white font-extrabold text-sm shadow-xs';
            verdictBadgeEl.textContent = '입력 점수 기준: 필기 모의 안정 합격권 충족 (모의 평균 ' + avg + '점)';
          } else if (hasBorderline) {
            verdictBadgeEl.className = 'px-4 py-2 rounded-xl bg-amber-600 text-white font-extrabold text-sm shadow-xs';
            verdictBadgeEl.textContent = '⚠️ 조건부 합격선 충족 (과락 경계선 주의, 평균 ' + avg + '점)';
          } else {
            verdictBadgeEl.className = 'px-4 py-2 rounded-xl bg-amber-500 text-white font-extrabold text-sm shadow-xs';
            verdictBadgeEl.textContent = '⚠️ 합격 기준 충족 · 점수 여유가 적습니다 (평균 ' + avg + '점)';
          }
        } else {
          var gap = (60.0 - parseFloat(avg)).toFixed(1);
          verdictBadgeEl.className = 'px-4 py-2 rounded-xl bg-amber-500 text-white font-extrabold text-sm shadow-xs';
          verdictBadgeEl.textContent = '⚡ 합격선까지 평균 +' + gap + '점 보완 필요';
        }
      }
    }

    // Sort by lowest score to generate tailored recommendations
    var sorted = scores.slice().sort(function(a, b) { return a.score - b.score; });
    var weakest = sorted[0];
    var secondWeakest = sorted[1];

    var roadmapBox = document.getElementById('pe-roadmap-box');
    if (roadmapBox) {
      var htmlContent = '<div class="font-bold text-ink-900 text-sm mb-2">🎯 과목별 진단 기반 맞춤형 학습 처방전:</div>';

      // 70점 미만의 실질적 취약 과목이 전혀 없는 고득점 상태 판별
      if (weakest.score >= 70) {
        htmlContent += '<div class="p-3 rounded-xl bg-emerald-50 border border-emerald-200 mb-2">';
        htmlContent += '<div class="font-bold text-emerald-900 text-xs mb-1">✅ 전 과목 고른 완성도 유지 중 (뚜렷한 취약 과목 없음)</div>';
        htmlContent += '<p class="text-xs text-ink-700 leading-relaxed">모든 과목이 70점 이상으로 균형 잡힌 탄탄한 실력을 갖추셨습니다. 특정 과목 보완보다는 실전 모의고사 150분 시간 안배 및 OMR 마킹 훈련을 주기적으로 진행하고, 2차 실기(물량산출·공정관리) 선행 학습을 추천합니다.</p>';
        htmlContent += '</div>';
      } else {
        htmlContent += '<div class="grid grid-cols-1 sm:grid-cols-2 gap-3 mb-2">';
        htmlContent += '<div class="p-3 rounded-lg bg-white border border-ink-100"><div class="font-bold text-rose-800 text-xs mb-1">최우선 보완 과목: ' + weakest.name + ' (' + weakest.score + '점)</div><p class="text-xs text-ink-600">' + weakest.keyTip + '</p></div>';
        if (secondWeakest.score < 70) {
          htmlContent += '<div class="p-3 rounded-lg bg-white border border-ink-100"><div class="font-bold text-amber-800 text-xs mb-1">차순위 보완 과목: ' + secondWeakest.name + ' (' + secondWeakest.score + '점)</div><p class="text-xs text-ink-600">' + secondWeakest.keyTip + '</p></div>';
        } else {
          htmlContent += '<div class="p-3 rounded-lg bg-white border border-ink-100"><div class="font-bold text-emerald-800 text-xs mb-1">차순위: ' + secondWeakest.name + ' (' + secondWeakest.score + '점)</div><p class="text-xs text-ink-600">안정권 점수입니다. 최우선 보완 과목의 취약 단원 집중에 주력하세요.</p></div>';
        }
        htmlContent += '</div>';
      }

      // 4단계 엄밀한 분기 조언 엔진 (Academic Rigor)
      const hasBorderlineScore = scores.some(function(item) { return item.score >= 40 && item.score <= 49; });
      const isComfortablePass = isPassed && (!hasBorderlineScore) && (parseFloat(avg) >= 65.0) && scores.every(function(item) { return item.score >= 50; });

      if (isCutoffFailed) {
        var failedNames = failedSubjects.map(function(item) { return item.name + '(' + item.score + '점)'; }).join(', ');
        htmlContent += '<div class="text-xs text-rose-900 font-bold mt-2 p-3 rounded-xl bg-rose-50 border border-rose-200 leading-relaxed">';
        htmlContent += '🚨 <strong>전략 조언 [과락 발생 - 집중 보완 필수]:</strong><br>';
        htmlContent += '과락 과목(' + failedNames + ')이 발생했습니다. 토목기사는 평균 점수와 무관하게 1과목이라도 40점 미만이면 전과목 불합격 처리됩니다. 해당 과목의 과년도 기출 빈출 기본 공식과 핵심 개념을 집중 학습하여 최소 40점 이상(안전선 50점)을 최우선 확보해야 합니다.';
        htmlContent += '</div>';
      } else if (!isPassed) {
        var gap = (60.0 - parseFloat(avg)).toFixed(1);
        htmlContent += '<div class="text-xs text-amber-900 font-semibold mt-2 p-3 rounded-xl bg-amber-50 border border-amber-200 leading-relaxed">';
        htmlContent += '💡 <strong>전략 조언 [과락 없음 · 평균 미달]:</strong><br>';
        htmlContent += '전 과목 과락(40점)은 면했으나 총점 합격선(평균 60.0점)에 평균 +' + gap + '점 부족합니다. 암기 비중이 높은 상하수도공학·측량학 등 전략 과목에서 75~80점 이상을 확보하여 응용역학 등 취약 과목의 점수 부족분을 방어하고 총점을 견인하세요.';
        htmlContent += '</div>';
      } else if (isPassed && !isComfortablePass) {
        if (hasBorderlineScore) {
          var borderlineNames = scores.filter(function(item) { return item.score <= 49; }).map(function(item) { return item.name + '(' + item.score + '점)'; }).join(', ');
          htmlContent += '<div class="text-xs text-amber-900 font-semibold mt-2 p-3 rounded-xl bg-amber-50/90 border border-amber-300 leading-relaxed">';
          htmlContent += '⚠️ <strong>전략 조언 [합격 기준 충족 · 과락 경계 주의]:</strong><br>';
          htmlContent += '모의 점수상 평균 합격 기준선(평균 ' + avg + '점)은 충족했으나, 40~49점 구간의 과락 경계 과목(' + borderlineNames + ')이 존재합니다. 실제 시험 당일 난이도 변동 시 과락 위험이 있으므로 해당 과목 기출을 집중 복습하여 최소 50점 이상 안전선을 확보하세요.';
          htmlContent += '</div>';
        } else {
          htmlContent += '<div class="text-xs text-amber-900 font-semibold mt-2 p-3 rounded-xl bg-amber-50/90 border border-amber-300 leading-relaxed">';
          htmlContent += '⚠️ <strong>전략 조언 [합격 기준 충족 · 점수 여유가 적습니다]:</strong><br>';
          htmlContent += '전 과목 과락 위험은 없으나 평균 점수(' + avg + '점)가 합격선(60.0점)에 근접하여 1~2문제 실수로 합격선 미달 위험이 있습니다. 암기 비중이 높은 상하수도·측량학 등 전략 과목을 70~80점대로 끌어올려 총점 여유를 확보하세요.';
          htmlContent += '</div>';
        }
      } else {
        htmlContent += '<div class="mt-2 p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 leading-relaxed space-y-2">';
        htmlContent += '<div class="font-extrabold flex items-center gap-1.5 text-emerald-950 text-xs sm:text-sm"><i class="fa-solid fa-circle-check text-emerald-600"></i><span>[입력 점수 분석] 전략 조언 [안정 합격권] (모의 평균 ' + avg + '점)</span></div>';
        htmlContent += '<p class="text-xs sm:text-[13px] text-emerald-900">전 과목 40점 이상(과락 기준 통과) 및 평균 60점 이상으로, 현재 입력하신 모의점수 기준 합격 요건을 충족합니다.</p>';
        htmlContent += '<div class="pt-2 border-t border-emerald-200/80 text-xs text-emerald-800 space-y-1">';
        htmlContent += '<p>💡 <strong>수험 준비 조언:</strong> 실제 시험에서는 회차별 난이도 편차와 계산 실수가 발생할 수 있으므로, 상하수도·측량학 등 고득점 과목의 감각을 유지하며 취약 단원을 지속 점검하세요. 여유 시간이 확보되면 2차 실기(물량산출·공정관리) 선행 학습을 병행하는 것이 좋습니다.</p>';
        htmlContent += '<p class="text-[11px] text-emerald-700 font-medium">※ 본 판정은 입력한 모의점수 기반의 시뮬레이션이며, 실제 국가기술자격 시험 합격을 보장하지 않습니다.</p>';
        htmlContent += '</div></div>';
      }

      roadmapBox.innerHTML = htmlContent;
    }
  }
  window.calculateCivilPePlan = calculateCivilPePlan;

  // =========================================================================
  
  // [v8.4 KEYBOARD ACCESSIBILITY: MODAL FOCUS TRAP (WCAG 2.1 2.4.3)]
  window.addEventListener('keydown', function(e) {
    if (e.key !== 'Tab') return;
    const modalIds = ['restore-confirm-modal', 'usage-guide-modal', 'civil-intro-modal', 'my-records-modal', 'global-search-modal', 'quiz-modal', 'detail-modal', 'vs-modal', 'consultation-modal', 'missing-requirements-modal', 'feedback-modal'];
    const topStackModal = (window._activeModalStack && window._activeModalStack.length > 0)
      ? window._activeModalStack[window._activeModalStack.length - 1].el
      : null;
    const activeModal = (topStackModal && !topStackModal.classList.contains('hidden'))
      ? topStackModal
      : modalIds
        .map(id => document.getElementById(id))
        .reverse()
        .find(el => el && !el.classList.contains('hidden'));
    if (!activeModal) return;

    const focusables = Array.from(activeModal.querySelectorAll(
      'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'
    )).filter(el => el.offsetParent !== null);
    if (focusables.length === 0) return;

    const firstEl = focusables[0];
    const lastEl = focusables[focusables.length - 1];

    if (e.shiftKey) {
      if (document.activeElement === firstEl || !activeModal.contains(document.activeElement)) {
        e.preventDefault();
        lastEl.focus();
      }
    } else {
      if (document.activeElement === lastEl || !activeModal.contains(document.activeElement)) {
        e.preventDefault();
        firstEl.focus();
      }
    }
  });

  // [v10.9 ENGINE] Global Quick Search Index & Engine (Expanded with Major Choice & Grad School Guides)
  // =========================================================================
  const GLOBAL_SEARCH_INDEX = [
    // [입학 준비생 · 학과 선택 · 대학원 가이드]
    { title: '입학 준비생을 위한 학과 선택 한 페이지 (토목 vs 건축·도시·환경 비교 & 고교 수학·물리 연결)', pillar: '입학 · 학과 선택', hash: '#/intro/major-choice', action: 'openIntroMajorChoice', desc: '고등학생·수험생·예비 신입생을 위한 토목공학과 vs 건축학과·건축공학과·도시공학과·환경공학과 차이점, 고교 수학(미적분·기하)·물리 연계 및 대학별 교육과정 비교법', tags: ['입학', '입학 준비', '입학준비', '입학 준비생', '고등학생', '고교생', '수험생', '신입생', '예비 신입생', '학과 선택', '학과선택', '전공 선택', '진학', '건축', '건축학과', '건축공학', '건축공학과', '도시공학', '환경공학', '건설환경공학', '수학', '물리', '미적분', '기하', '벡터', '교육과정', '커리큘럼'] },
    { title: '생활 속 토목공학 1분 입문 가이드 (교량·터널·상하수도·스마트건설)', pillar: '입학 · 입문', hash: '#/intro', action: 'openCivilIntroModal', desc: '고등학생·신입생 눈높이에서 쉽게 이해하는 우리 주변의 6대 토목 분야와 5단계 엔지니어 역할 안내', tags: ['입학', '입문', '고등학생', '신입생', '1학년', '생활 속 토목', '토목이란', '토목공학 소개', '교량', '터널', '상하수도', '스마트건설', '학부모', '시작 안내'] },
    { title: '대학원 진학 판단 7단계 체크리스트 & 연구실(석사·박사) 선택 가이드', pillar: '진로 비교 → 대학원', hash: '#/careers/grad', desc: '학부 취업 vs 대학원(석사·박사) 진학 의사결정 7단계 기준, 구조·지반·수자원 연구실 확인사항 및 실무 툴 도달 기준', tags: ['대학원', '대학원 가이드', '대학원 진학', '석사', '박사', '학석사', '학석사연계', '연구실', '랩실', '구조 석사', '지반 석사', '수자원 석사', '진학', '학부 연구생'] },

    // [4대 실무 도구]
    { title: '내 준비 계획 (이번 주 할 일 & 12주 준비 예시)', pillar: '내 계획', hash: '#/planner', desc: '시공·설계·주요 SOC 공기업·감리·피보팅 5대 트랙 12주 준비 예시 및 이번 주 할 일 체크리스트', tags: ['이번 주', '이번주', '할 일', '할일', '준비 계획', '준비계획', '체크리스트', '내 계획', '내계획', '액션플래너', '플래너', '로드맵', '진행률'] },
    { title: '단순보 손계산·단위 점검 (기초 역학 복습 & MIDAS 연계)', pillar: '구조 직무(설계) · 기초 복습', hash: '#/learn/beam', desc: '단면2차모멘트, 전단력, 휨모멘트, 처짐 손계산 단위 점검 및 MIDAS 전산해석 상호 검산', tags: ['단순보', '처짐', '모멘트', '전단력', '검산', '단위', 'MIDAS', '보', '구조설계'] },
    { title: '토목기사 6과목 점수 진단 및 맞춤 학습계획', pillar: '취업 준비', hash: '#/prep/checklist#civil-pe-planner', desc: '응용역학·측량·수리·철콘·토질·상하수도 0~100점 과락 진단 및 맞춤 처방전', tags: ['기사', '토목기사', '점수', '과락', '학습계획', '필기', '처방전', '기사진단', '기사 진단', '토목 기사'] },
    { title: '진로별 연봉 성장 곡선 및 생애소득 분석', pillar: '진로 참고자료', hash: '#/careers/lifecycle', desc: '시공사·설계사·공기업·공무원의 연차별 연봉 추이 및 생애소득 비교 분석', tags: ['연봉', '생애소득', '연봉성장곡선', '실수령액', '시공사연봉', '설계사연봉', '공기업연봉'] },
    { title: '목표 기관별 채용공고 메타데이터 연동 카드', pillar: '취업 준비', hash: '#/prep/checklist#recruitment-eligibility-checker', desc: '도로공사·LH·국가직/지방직 9·7급 공식 공고 및 시공·설계사 준비 예시 판정', tags: ['채용공고', '도로공사', 'LH', '공무원', '7급', '9급', '국가직 7급', '국가직7급', '대형 시공사', '설계사', '자격요건'] },

    // [핵심 실전 학습 & 기술면접 가이드]
    { title: 'KDS·KCS 현장 연계 역학 학습 워크시트', pillar: '전공 학습', hash: '#/learn/beam#kds-worksheet', desc: '설계기준(KDS)과 시방서(KCS) 기준 탄성 해석과 현장 거동 비교 고찰', tags: ['KDS', 'KCS', '워크시트', '시방서', '설계기준', '탄성', '균열'] },
    { title: '실무 도면·구조계산서 6대 자체 검산 점검표', pillar: '전공 학습', hash: '#/learn/beam#checklist-6rules', desc: '단위 일치, 평형조건, 부호규약, 지점반력 합리성 6대 자가 체크리스트', tags: ['검산', '체크리스트', '점검표', '도면', '구조계산서', 'FBD'] },
    { title: '토목 4대 진로별 실제 상황면접(인성면접) 4선', pillar: '취업 준비', hash: '#/prep/interview#situational-interview-guide', desc: '타설 강행, 구조계산서 오류, 소음 민원, 무단 반입 자재 5차원 소통 가이드', tags: ['상황면접', '인성면접', '면접', '타설', '피복', '감리', '민원', '시험성적서'] },
    { title: '미래 건설엔지니어링 심층 기술면접 3선', pillar: '취업 준비', hash: '#/prep/interview#future-tech-interview', desc: 'OSC/모듈러 양중 위험, 스마트토공 드론 측량 오차, 저탄소 배합 및 KCS 표준시방', tags: ['기술면접', '모듈러', 'OSC', '스마트건설', '드론', '측량', 'KCS', '저탄소', '양생'] },
    { title: '빈출 전공 구술면접 10대 핵심 족보', pillar: '취업 준비', hash: '#/prep/interview#interview-faq-10', desc: '모멘트 분배법, 전단지연, 지지력 파괴 메커니즘, 흙막이 가시설 핵심 문답', tags: ['면접', '구술면접', '족보', '모멘트', '전단지연', '지지력', '흙막이', '기출'] },
    { title: '기술면접 4대 구조화 분석 프레임워크', pillar: '취업 준비', hash: '#/prep/interview#tech-interview-frameworks', desc: '현상-원인-공학적검토-해결책-사후모니터링 5단계 구조화 답변 공식', tags: ['프레임워크', '면접', '구조화', 'STAR', '답변법', '기술면접'] },
    { title: '반도체 FAB · 배터리 하이테크 인프라 가이드', pillar: '진로·직무 탐색', hash: '#/careers/pivoting#hitech-infra-track', desc: 'BBN VC-E~VC-F 미진동 제어, 매스 콘크리트 기초, 초순수(UPW) 유틸리티', tags: ['하이테크', 'FAB', '반도체', '배터리', '클린룸', '미진동', 'VC', '초순수', 'UPW'] },
    { title: '군 복무·장기 휴학생 4주 역학 리셋 가이드', pillar: '학년별 계획', hash: '#/grade#military-mechanics-reset', desc: '자유물체도(FBD), 단면계수, 보 부재력도 28일 단기 공백 극복 로드맵', tags: ['군대', '복학', '휴학', '역학', '리셋', 'FBD', '단면계수', '부재력도'] },
    { title: '토목 직무별 추천 실습 도구 및 검산 가이드 (AutoCAD · MIDAS · Excel · QGIS · Civil 3D)', pillar: '전공 실습 · 직무 도구', hash: '#/learn/course#software-mini-templates', desc: '직무별 관련 도구, 추천 실습 주제, 예상 산출물 및 손계산 상호 검산 기준', tags: ['소프트웨어', '캐드', '마이더스', '엑셀', 'QGIS', 'Civil 3D', 'MIDAS', 'AutoCAD', '검산'] },
    { title: '전공 포트폴리오 6대 분야 및 3단계 평가 루브릭', pillar: '전공 학습', hash: '#/learn/course#portfolio-rubric', desc: '구조·지반·수자원·도로·BIM·GIS 실무 설계 산출물 구성 및 평가 기준', tags: ['포트폴리오', '루브릭', '평가', '보고서', '도면', '설계성과품'] },
    { title: '검증된 1차 공학·채용 공식 포털 북마크', pillar: '취업 준비', hash: '#/prep/intel#official-bookmarks-map', desc: 'ALIO, DART, 국가건설기준센터(KCS/KDS), 건설기술인협회(역량지수), 코콘', tags: ['북마크', 'ALIO', 'DART', 'KDS', 'KCS', '건설기술인', '역량지수', '코콘'] },
    { title: '12문항 6축 다면 진로 선호 탐색', pillar: '진로 선호 탐색', hash: '#/quiz', action: 'openQuizModal', desc: '근무지, 수리계산, 현장지향, 워라밸, 전문자격 선호 성향 탐색 및 TOP 3 진로 후보 매칭', tags: ['진로 선호 탐색', '선호 탐색', '진단', '퀴즈', '적성', '선호도', '성향', '6축', '테스트', '진로진단', '진로 퀴즈'] },

    // [8대 설계 부서 직무 가이드 - 8대 부서 1:1 정합 동기화]
    { title: '8대 설계 부서 탐색기 (직무 카드 & 상세 뷰)', pillar: '진로·직무 탐색', hash: '#/careers/explorer', desc: '도로, 철도/공항, 구조(교량), 터널/지하, 지반(토질), 가시설/지하안전, 수자원, 상하수도 8대 핵심 직무 분석', tags: ['설계', '구조', '도로', '지반', '수자원', '철도', '터널', '상하수도', '엔지니어링'] },
    { title: '도로부 (노선·선형 설계) 직무 가이드', pillar: '진로·직무 탐색', hash: '#/careers/road_main', desc: '평면·종단 선형설계, 토공 밸런스, Civil 3D, 스마트 도로 BIM', tags: ['도로', '선형', '토공', 'Civil 3D', '고속도로', '도로부', '노선'] },
    { title: '철도 · 공항 시설부 직무 가이드', pillar: '진로·직무 탐색', hash: '#/careers/rail_airport', desc: '철도 선형, 궤도구조, 정거장 배선 계획, 공항 활주로 및 에어사이드 인프라', tags: ['철도', '공항', '궤도', '선형', 'GTX', '고속철도', '활주로', '철도부'] },
    { title: '구조부 (교량) 직무 가이드', pillar: '진로·직무 탐색', hash: '#/careers/bridge_struct', desc: '상부공·하부공 구조해석, 교량 계획, MIDAS Civil 실무, 내진 성능 평가', tags: ['구조', '교량', 'MIDAS', '내진', '교량설계', '상부구조', '구조부'] },
    { title: '터널 및 지하구조부 직무 가이드', pillar: '진로·직무 탐색', hash: '#/careers/tunnel_underground', desc: 'NATM/TBM 터널 굴착, 지보패턴 설계, 개착식 지하구조물 및 환기·방재 계획', tags: ['터널', 'NATM', 'TBM', '지하구조물', '지보재', '터널부'] },
    { title: '지반부 (토질·기초) 직무 가이드', pillar: '진로·직무 탐색', hash: '#/careers/geotech_soil', desc: '시추 주상도 분석, 사면안정 해석, 얕은기초·말뚝기초 지지력, 연약지반 개량', tags: ['지반', '토질', '기초', '사면안정', '말뚝', '연약지반', '지반부'] },
    { title: '가시설 · 지하안전평가부 직무 가이드', pillar: '진로·직무 탐색', hash: '#/careers/geotech_underground_safety', desc: '도심 흙막이 가시설, 지하수 흐름 해석, 지반침하(싱크홀) 방지 지하안전평가', tags: ['지하안전', '가시설', '흙막이', '싱크홀', '지반침하', '안전진단'] },
    { title: '수자원부 (하천·댐·방재) 직무 가이드', pillar: '진로·직무 탐색', hash: '#/careers/water_river', desc: 'HEC-RAS 수리계산, 강우 유출 해석, 하천 기본계획, 제방 안정성 검토', tags: ['수자원', '하천', 'HEC-RAS', '홍수', '수문', '수자원부', '물관리', '방재'] },
    { title: '상하수도 · 환경설비부 직무 가이드', pillar: '진로·직무 탐색', hash: '#/careers/water_supply', desc: '상수 송배수 관망 해석(EPANET), 하수처리장 지하화, 빗물펌프장 및 환경 인프라', tags: ['상하수도', '상수도', '하수도', '수처리', 'EPANET', '관망', '환경'] },

    // [종합 커리어 & 로드맵]
    { title: '토목 엔지니어 연봉 & 커리어 수명 생애주기 곡선', pillar: '진로 참고자료', hash: '#/careers/lifecycle', desc: '시공사, 설계사, 공기업, 공무원 연차별 연봉 성장 및 10년차 기술사 골든크로스', tags: ['연봉', '생애주기', '초봉', '기술사', '골든크로스', '커리어수명', '상승곡선'] },
    { title: '정년 이후 평생 커리어 (감리·안전·진단·평가)', pillar: '진로 참고자료', hash: '#/careers/lifelong', desc: '건설사업관리(감리), 안전점검·정밀안전진단, 지하안전평가, 공공평가위원 로드맵', tags: ['정년', '감리', '안전', '진단', '시니어', '평가위원', '건설사업관리'] },
    { title: '탈토 및 인접 유망 분야 다른 분야로 진출하기', pillar: '진로·직무 탐색', hash: '#/careers/pivoting', desc: '부동산 개발(디벨로퍼), 부동산신탁사, 건설금융(PF), 환경·ESG 컨설팅', tags: ['탈토', '피보팅', '디벨로퍼', '신탁사', 'PF', '금융', 'ESG'] },
    { title: '토목 4대 진로 종합 비교표 (공공 발주처[공기업·공무원] · 설계 · 시공 · CM/감리)', pillar: '진로·직무 탐색', hash: '#/careers/paths', desc: '공공 발주처(SOC 공기업·토목직 공무원), 엔지니어링 설계사, 종합건설 시공사, 건설사업관리(CM·감리) 4대 진로 심층 비교', tags: ['진로', '비교', '시공사', '설계사', '공기업', '공무원', '감리', 'CM', '4대진로'] },
    { title: '학년별 전공 학점 & 포트폴리오 관리 가이드 (입학 전~4학년)', pillar: '학년별 계획', hash: '#/grade', desc: '입학 준비생(고교 수학·물리·교육과정 비교), 1학년 기초, 2학년 3대 역학, 3학년 응용역학/기사, 4학년 취업 공채 전략', tags: ['입학', '입학 준비', '고등학생', '신입생', '1학년', '2학년', '3학년', '4학년', '학점', '포트폴리오', '로드맵', '학년별', '교육과정', '커리큘럼'] },
    { title: '4학년 최종 합격 90일 카운트다운 로드맵', pillar: '학년별 계획', hash: '#/grade/senior', desc: 'D-90 서류완성, D-60 전공필기/인적성 집중, D-30 모의면접 최종 합격 프로토콜', tags: ['4학년', '90일', '카운트다운', 'D-day', '합격', '취업일정'] },
    { title: '선배들이 자주 묻는 학부생 현실 FAQ 4선 (학점·대학원·자격증·복수전공)', pillar: '취업 준비', hash: '#/prep/interview#freshman-qa', desc: '학점 3.0 극복법, 대학원(석사) 진학 vs 취업 비교, 민간 자격증 효용성, 건축·비전공·복수전공 진입 전략', tags: ['FAQ', '질문', '학점', '대학원', '석사', '자격증', '비전공자', '복수전공', '건축', '고민'] }
  ];

  window._lastActiveSearchElement = null;
  window.openGlobalSearch = function() {
    window._lastActiveSearchElement = document.activeElement;
    const modal = document.getElementById('global-search-modal');
    const input = document.getElementById('global-search-input');
    if (modal) {
      modal.classList.remove('hidden');
      if (typeof window.pushActiveModal === 'function') {
        window.pushActiveModal('global-search-modal', window.closeGlobalSearch);
      }
      if (input) {
        input.value = '';
        setTimeout(() => input.focus(), 50);
      }
      filterGlobalSearch();
    }
  };

  window.closeGlobalSearch = function() {
    const modal = document.getElementById('global-search-modal');
    if (modal) modal.classList.add('hidden');
    if (typeof window.removeActiveModal === 'function') {
      window.removeActiveModal('global-search-modal');
    }
    if (window._lastActiveSearchElement && typeof window._lastActiveSearchElement.focus === 'function') {
      window._lastActiveSearchElement.focus();
    }
  };

  window.setSearchQuery = function(q) {
    const input = document.getElementById('global-search-input');
    if (input) {
      input.value = q;
      filterGlobalSearch();
      input.focus();
    }
  };

  // [v10.9 UPDATED] 학생 일상 표현 및 문장형 질문 인텐트 사전 (입학·학과 선택·고등학생·건축·대학원 포함)
  const QUERY_INTENT_MAP = [
    { pattern: /(입학|고등학생|고교생|수험생|예비\s*신입생|학과\s*선택|학과선택|전공\s*선택|진학|교육과정|커리큘럼)/i, tags: ['입학', '입학 준비', '고등학생', '학과 선택', '건축', '교육과정', '생활 속 토목'] },
    { pattern: /(건축|건축공학|건축학과|도시공학|환경공학|차이)/i, tags: ['건축', '건축공학', '학과 선택', '입학', '도시공학', '환경공학'] },
    { pattern: /(대학원|석사|박사|연구실|랩실|학석사)/i, tags: ['대학원', '대학원 가이드', '석사', '박사', '연구실', 'FAQ'] },
    { pattern: /(수학|물리|미적분|기하|벡터)/i, tags: ['수학', '물리', '입학', '학과 선택', '고등학생', '단순보'] },
    { pattern: /(토목|토목공학).*(뭐|무엇|일이야|하는일|개요|소개|처음|시작|기초)/i, tags: ['생활 속 토목', '입학', '학과 선택', '비교표', '토목이란', '시작 안내'] },
    { pattern: /(현장\s*말고|사무실|내근|실내|오피스|설계|컴퓨터)/i, tags: ['설계사', '엔지니어링', '오피스', 'MIDAS', '수도권'] },
    { pattern: /(복학|군대|까먹|리셋|역학\s*리셋)/i, tags: ['복학생', '역학 리셋', '응용역학', '손계산', '검산기'] },
    { pattern: /(뭐부터|순서|시작|어떻게\s*준비|취업\s*준비|가이드)/i, tags: ['학년별', '이번 주', '체크리스트', '로드맵', '준비 계획', '할 일'] },
    { pattern: /(물\s*관련|비\s*많이|침수|홍수|하천|수도|상하수도|수자원)/i, tags: ['수자원', '상하수도', '환경', '하천', '댐'] },
    { pattern: /(연봉|돈|월급|실수령|소득|공제|초봉|가처분)/i, tags: ['가처분소득', '연봉', '실수령액', '공제율', '월급'] },
    { pattern: /(기사|자격증|쌍기사|필기|실기|과락|처방전)/i, tags: ['토목기사', '기사진단', '안전기사', '과락', '점수'] }
  ];
  window.GLOBAL_SEARCH_INDEX = GLOBAL_SEARCH_INDEX;

  window.CN_SEARCH_SYNONYMS = {
    '자소서': ['자기소개서'], '자기소개서': ['자소서'], '토익': ['toeic', '어학'], 'toeic': ['토익', '어학'], '오픽': ['opic', '스피킹'], '토스': ['toeic speaking', '스피킹'],
    '어학': ['toeic', '토익', '오픽'], '캐드': ['autocad', 'cad'], '오토캐드': ['autocad'], '마이다스': ['midas'], '도공': ['도로공사'], '수공': ['수자원공사', 'k-water'],
    '토지주택': ['lh'], '합격률': ['합격 기준'], '신입교육': ['최초교육', '기본교육', '입사 첫'], '입사준비': ['입사 첫'], '합격선': ['합격 기준'], '커트라인': ['합격 기준'], '시험일': ['일정', '접수'], '일정': ['접수', '시험일', '발표'],
    '월급': ['연봉', '초봉'], '연봉': ['초봉', '급여'], '초봉': ['연봉'], '신입': ['입사 첫', '신입'], '입사': ['입사 첫', '신입'], '교육': ['최초교육', '기본교육'],
    '인적성': ['ncs', '인적성'], '말따먹기': ['서술형', '말따먹기'], '서술형': ['말따먹기'], '계산문제': ['계산'], '계산': ['계산문제'], '면접': ['기술면접'],
    '공무원': ['9급', '7급'], '공기업': ['ncs', '도로공사', 'lh'], '인턴': ['현장실습'], '현장실습': ['인턴'], '경력': ['경력 신고', '경력관리'], '이직': ['커리어'],
    '기술사': ['pe'], '석사': ['대학원'], '자격증': ['기사'], '공식': ['공식 모음'], '시험': ['토목기사 시험', '필기', '실기']
  };
  window.CN_SEARCH_SYNONYMS = window.CN_SEARCH_SYNONYMS;

  window.QUERY_INTENT_MAP = QUERY_INTENT_MAP;

  // 화면 제목(h2~h4·접힘 제목)을 자동으로 색인해 본문 키워드도 검색되도록 보강
  window.CN_SECTION_ROUTES = window.CN_SECTION_ROUTES || {
    'paths': { hash: '#/careers/paths', label: '진로 비교' }, 'explorer': { hash: '#/careers/explorer', label: '8대 설계 직무' },
    'career-lifecycle': { hash: '#/careers/lifecycle', label: '연봉·커리어' }, 'lifelong-career-guide': { hash: '#/careers/lifelong', label: '입사 후 커리어' },
    'pivoting-guide': { hash: '#/careers/pivoting', label: '토목 + 다른 길' }, 'grad-school-guide': { hash: '#/careers/grad', label: '대학원' },
    'spec-checklist': { hash: '#/prep/checklist', label: '채용요건 진단' }, 'career-intel': { hash: '#/prep/intel', label: '채용 기준' },
    'interview-cheatsheet': { hash: '#/prep/interview', label: '기술면접' }, 'course-portfolio-guide': { hash: '#/learn/course', label: '전공·포트폴리오' },
    'grade-guide-section': { hash: '#/grade', label: '학년별 로드맵' }, 'senior-roadmap': { hash: '#/grade/senior', label: '4학년 로드맵' },
    'action-planner': { hash: '#/planner', label: '내 계획' },
    'calc-practice-section': { hash: '#/learn/calc', label: '실기 계산문제' }, 'exam-guide-section': { hash: '#/learn/exam', label: '기사 시험 안내' },
    'starter-basics-section': { hash: '#/learn/basics', label: '도면·용어 기초' }, 'jobprep-docs-section': { hash: '#/prep/docs', label: '자소서·NCS' },
    'first-job-section': { hash: '#/planner/firstjob', label: '입사 첫 달' },
    'cn-home-faq': { hash: '#/', label: '자주 찾는 질문' }
  };
  function cnBuildSearchIndex() {
    if (window._cnSearchIdx) return window._cnSearchIdx;
    const out = []; let n = 0;
    Object.keys(window.CN_SECTION_ROUTES).forEach(secId => {
      const sec = document.getElementById(secId);
      if (!sec) return;
      const meta = window.CN_SECTION_ROUTES[secId];
      sec.querySelectorAll('h2, h3, h4, summary, [data-cn-index]').forEach(h => {
        const title = (h.textContent || '').replace(/\s+/g, ' ').trim();
        if (title.length < 4 || title.length > 90) return;
        let box = h.parentElement;
        for (let i = 0; i < 3 && box && box !== sec; i++) {
          if ((box.textContent || '').length > 400) break;
          box = box.parentElement;
        }
        const body = (h.hasAttribute('data-cn-index') ? (h.textContent + ' ' + ((h.nextElementSibling || {}).textContent || '')) : ((box || h).textContent || '')).replace(/\s+/g, ' ').trim().slice(0, 1500);
        if (!h.id) h.id = 'cn-s-' + (n++);
        const href = h.getAttribute('data-cn-href');
        out.push({ title: title, pillar: meta.label, hash: href || (meta.hash + '#' + h.id), desc: body.replace(title, '').trim().slice(0, 140), body: body, dyn: true, faq: !!href });
      });
    });
    window._cnSearchIdx = out;
    return out;
  }
  window.cnBuildSearchIndex = cnBuildSearchIndex;

  window.filterGlobalSearch = function() {
    const input = document.getElementById('global-search-input');
    const resultsContainer = document.getElementById('global-search-results');
    if (!resultsContainer) return;

    const query = input ? input.value.trim().toLowerCase() : '';
    let matches = GLOBAL_SEARCH_INDEX;
    const SEARCH_POOL = query ? GLOBAL_SEARCH_INDEX.concat(cnBuildSearchIndex()) : GLOBAL_SEARCH_INDEX;

    if (query) {
      // 1. 인텐트 매핑 검사
      let matchedIntentTags = [];
      QUERY_INTENT_MAP.forEach(intent => {
        if (intent.pattern.test(query)) {
          matchedIntentTags.push(...intent.tags);
        }
      });

      // 2. 단어 분리 · 붙여쓰기 무시 · 동의어
      const SYN = window.CN_SEARCH_SYNONYMS || {};
      const compact = (s) => String(s || '').toLowerCase().replace(/[\s·\-_/()\[\]'".,:!?]+/g, '');
      const qc = compact(query);
      const rawWords = query.split(/\s+/).filter(Boolean);
      const cleanWords = rawWords.map(w => w.replace(/[은는이가을를과와에서부터로으로하다]+$/, '')).filter(w => w.length > 0);
      const synWords = [];
      Object.keys(SYN).forEach(k => { const kc = compact(k); if (qc.includes(kc) || cleanWords.some(w => compact(w) === kc)) synWords.push(...SYN[k]); });

      // 3. 점수: 제목 > 본문, 검색어 전체 > 낱말, 동의어는 보조
      const scoredItems = [];
      const seen = new Set();
      SEARCH_POOL.forEach(item => {
        const title = String(item.title || '').toLowerCase(), titleC = compact(title);
        const body = (String(item.desc || '') + ' ' + String(item.body || '') + ' ' + String(item.pillar || '') + ' ' + (item.tags || []).join(' ')).toLowerCase(), bodyC = compact(body);
        let score = 0, core = false, hitAll = true;
        if (qc && titleC.includes(qc)) { score += 40; core = true; } else if (qc && bodyC.includes(qc)) { score += 14; core = true; }
        cleanWords.forEach(w => { const wc = compact(w); if (!wc) return; if (titleC.includes(wc)) { score += 10; core = true; } else if (bodyC.includes(wc)) { score += 3; core = true; } else hitAll = false; });
        synWords.forEach(w => { const wc = compact(w); if (!wc) return; if (titleC.includes(wc)) { score += 9; core = true; } else if (bodyC.includes(wc)) { score += 2; core = true; } });
        if (!core) return;
        if (hitAll && cleanWords.length > 1) score += 10;
        matchedIntentTags.forEach(tag => { if ((title + ' ' + body).includes(String(tag).toLowerCase())) score += 2; });
        if (item.faq) score += 6;
        const key = item.hash + '|' + title;
        if (seen.has(key)) return; seen.add(key);
        let shown = item;
        if (item.dyn && item.body) {
          const terms = [query].concat(cleanWords, synWords).map(t => String(t).toLowerCase()).filter(t => t.length >= 2);
          const low = String(item.body).toLowerCase(); let at = -1;
          for (const t of terms) { const k = low.indexOf(t); if (k > 60) { at = k; break; } if (k >= 0) { at = -1; break; } }
          if (at > 60) shown = Object.assign({}, item, { desc: '…' + String(item.body).slice(at - 40, at + 110).trim() + '…' });
        }
        scoredItems.push({ item: shown, score });
      });

      if (scoredItems.length > 0) {
        scoredItems.sort((a, b) => b.score - a.score);
        matches = scoredItems.map(si => si.item).slice(0, 14);
      } else {
        matches = [];
      }
      // 토목기사 실기 문항도 함께 검색
      if (Array.isArray(window.PRACTICAL_EXAM_DB) && query.length >= 2) {
        const hits = window.PRACTICAL_EXAM_DB.filter(q => ((q.question || '') + ' ' + (q.modelAnswer || '')).toLowerCase().includes(query));
        if (hits.length) {
          matches.unshift({ title: '토목기사 실기 문항 ' + hits.length + '개에서 \'' + query + '\' 찾음', pillar: '기사 공부', hash: '#/learn/practical', action: 'prac:' + encodeURIComponent(query), desc: hits.slice(0, 2).map(q => q.title).join(' · ') });
        }
      }
    }

    if (matches.length === 0) {
      resultsContainer.innerHTML = `
        <div class="p-5 text-center text-ink-500">
          <div class="text-sm font-bold text-ink-800 mb-1">일치하는 검색 결과를 찾지 못했습니다.</div>
          <p class="text-xs text-ink-500 mb-3.5">아래 추천 경로에서 원하는 정보를 바로 찾아보세요:</p>
          <div class="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs font-bold text-left">
            <button type="button" onclick="closeGlobalSearch(); openCivilIntroModal();" class="p-2.5 rounded-xl bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-200 flex items-center justify-between cursor-pointer">
              <span>🌱 생활 속 토목 알아보기</span>
              <i class="fa-solid fa-chevron-right text-[10px]"></i>
            </button>
            <button type="button" onclick="closeGlobalSearch(); window.location.hash='#/careers';" class="p-2.5 rounded-xl bg-brand-50 hover:bg-brand-100 text-brand-800 border border-brand-200 flex items-center justify-between cursor-pointer">
              <span>🏛️ 4대 진로 비교표 보기<!-- 5대 진로 비교표 --></span>
              <i class="fa-solid fa-chevron-right text-[10px]"></i>
            </button>
            <button type="button" onclick="closeGlobalSearch(); window.location.hash='#/grade';" class="p-2.5 rounded-xl bg-indigo-50 hover:bg-indigo-100 text-indigo-800 border border-indigo-200 flex items-center justify-between cursor-pointer">
              <span>🎓 학년별 맞춤 계획</span>
              <i class="fa-solid fa-chevron-right text-[10px]"></i>
            </button>
            <button type="button" onclick="closeGlobalSearch(); window.location.hash='#/careers/paths#action-planner';" class="p-2.5 rounded-xl bg-amber-50 hover:bg-amber-100 text-amber-800 border border-amber-200 flex items-center justify-between cursor-pointer">
              <span>📝 이번 주 할 일 계획표</span>
              <i class="fa-solid fa-chevron-right text-[10px]"></i>
            </button>
          </div>
        </div>
      `;
      return;
    }

    function highlightQuery(text, words) {
      if (!text || !words || words.length === 0) return escapeHtml(text);
      let safe = escapeHtml(text);
      words.forEach(w => {
        if (!w || w.length < 1) return;
        const escW = w.split('').map(c => ('[-/\\^$*+?.()|[\]{}]'.includes(c) ? '\\' + c : c)).join('');
        try {
          const reg = new RegExp('(' + escW + ')', 'gi');
          safe = safe.replace(reg, '<mark class="bg-amber-100 text-amber-900 font-bold px-0.5 rounded">$1</mark>');
        } catch (e) {}
      });
      return safe;
    }

    let htmlStr = '';
    const queryWords = query ? query.split(/\s+/).filter(Boolean) : [];
    matches.forEach(item => {
      const actionParam = item.action ? item.action : '';
      const hlTitle = highlightQuery(item.title, queryWords);
      const hlDesc = highlightQuery(item.desc, queryWords);

      htmlStr += `
        <button type="button" onclick="navigateToSearchResult('${item.hash}', '${actionParam}')" class="w-full text-left p-3 rounded-2xl hover:bg-slate-100/90 focus:bg-slate-100/90 focus:ring-2 focus:ring-brand-500 focus:outline-hidden cursor-pointer transition flex items-start justify-between gap-3 group border border-transparent hover:border-ink-200">
          <div class="flex-1 min-w-0">
            <div class="flex flex-wrap items-center gap-1.5 mb-1">
              <span class="px-2 py-0.5 rounded-md bg-brand-50 text-brand-700 text-[11px] font-bold shrink-0 border border-brand-100">${item.pillar}</span>
            </div>
            <strong class="text-sm font-bold text-ink-900 group-hover:text-brand-600 group-focus:text-brand-600 leading-snug line-clamp-2 block">${hlTitle}</strong>
            <p class="text-xs text-ink-600 leading-relaxed line-clamp-2 mt-1">${hlDesc}</p>
          </div>
          <i class="fa-solid fa-arrow-right text-xs text-ink-300 group-hover:text-brand-600 group-focus:text-brand-600 group-hover:translate-x-0.5 transition-all mt-2 shrink-0" aria-hidden="true"></i>
        </button>
      `;
    });
    resultsContainer.innerHTML = htmlStr;
  };
  window.navigateToSearchResult = function(targetHash, action) {
    closeGlobalSearch();
    if (action && action.indexOf('prac:') === 0) {
      const term = decodeURIComponent(action.slice(5));
      window.location.hash = '#/learn/practical';
      setTimeout(() => {
        if (typeof window.startPracticalMode === 'function') window.startPracticalMode('all');
        if (typeof window.handlePracticalSearch === 'function') window.handlePracticalSearch(term);
      }, 250);
      return;
    }
    if (action === 'openIntroMajorChoice' || targetHash === '#/intro/major-choice') {
      if (typeof openCivilIntroModal === 'function') {
        openCivilIntroModal('intro-sec-major-choice');
      }
      return;
    }
    if (action === 'openCivilIntroModal' || targetHash === '#/intro') {
      if (typeof openCivilIntroModal === 'function') {
        openCivilIntroModal();
      }
      return;
    }
    if (action === 'openQuizModal' || targetHash === '#/quiz') {
      if (typeof openQuizModal === 'function') {
        openQuizModal();
      }
      return;
    }
    if (targetHash) {
      if (window.location.hash === targetHash) {
        if (typeof handleHashRoute === 'function') {
          handleHashRoute();
        }
        const parts = targetHash.split('#').filter(Boolean);
        const subId = parts.length > 1 ? parts[parts.length - 1] : null;
        if (subId && typeof scrollToSubSection === 'function') {
          scrollToSubSection(subId, 'smooth');
        }
      } else {
        window.location.hash = targetHash;
      }
    }
  };

  // 단축키 '/' 및 'Ctrl+K' 리스너
  document.addEventListener('keydown', function(e) {
    if ((e.key === '/' || (e.ctrlKey && e.key === 'k') || (e.metaKey && e.key === 'k')) && !['INPUT', 'TEXTAREA', 'SELECT'].includes(document.activeElement?.tagName)) {
      e.preventDefault();
      openGlobalSearch();
    }
  });


  // [v9.4 UNIFIED ESCAPE & A11Y MODAL REGISTRY (호환성 유지)]
  const ALL_MODAL_HANDLERS = [
    { id: 'restore-confirm-modal', close: () => typeof closeRestoreConfirmModal === 'function' && closeRestoreConfirmModal() },
    { id: 'usage-guide-modal', close: () => typeof closeUsageGuideModal === 'function' && closeUsageGuideModal() },
    { id: 'civil-intro-modal', close: () => typeof closeCivilIntroModal === 'function' && closeCivilIntroModal() },
    { id: 'my-records-modal', close: () => typeof closeMyRecordsModal === 'function' && closeMyRecordsModal() },
    { id: 'global-search-modal', close: () => typeof closeGlobalSearch === 'function' && closeGlobalSearch() },
    { id: 'quiz-modal', close: () => typeof closeQuizModal === 'function' && closeQuizModal() },
    { id: 'detail-modal', close: () => typeof closeDetailModal === 'function' && closeDetailModal() },
    { id: 'vs-modal', close: () => typeof closeVSModal === 'function' && closeVSModal() },
    { id: 'consultation-modal', close: () => typeof closeConsultationModal === 'function' && closeConsultationModal() },
    { id: 'missing-requirements-modal', close: () => typeof closeMissingRequirementsModal === 'function' && closeMissingRequirementsModal() },
    { id: 'feedback-modal', close: () => typeof closeFeedbackModal === 'function' && closeFeedbackModal() }
  ];
  window.ALL_MODAL_HANDLERS = ALL_MODAL_HANDLERS;

  // [v9.9 W3C CENTRALIZED MODAL STACK MANAGER & FOCUS TRAP]
  window._activeModalStack = [];

  window.openModal = function(modalId, closeFn) {
    const el = document.getElementById(modalId);
    if (!el) return;
    el.classList.remove('hidden');
    if (typeof document !== 'undefined' && document.body && document.body.style) {
      document.body.style.overflow = 'hidden';
    }
    window.pushActiveModal(modalId, closeFn || function() { window.closeModal(modalId); });
  };

  window.closeModal = function(modalId) {
    const el = document.getElementById(modalId);
    if (el) el.classList.add('hidden');
    window.removeActiveModal(modalId);
    if (!window._activeModalStack || window._activeModalStack.length === 0) {
      if (typeof document !== 'undefined' && document.body && document.body.style) {
        document.body.style.overflow = '';
      }
    }
  };

  window.pushActiveModal = function(modalId, closeFn) {
    window._activeModalStack = window._activeModalStack.filter(m => m.id !== modalId);
    const modalEl = document.getElementById(modalId);
    const prevFocus = document.activeElement;
    window._activeModalStack.push({
      id: modalId,
      el: modalEl,
      prevFocus: prevFocus,
      closeFn: closeFn || function() {
        if (modalEl) modalEl.classList.add('hidden');
      }
    });

    if (modalEl) {
      if (typeof setTimeout === 'function') {
        setTimeout(() => {
          const focusable = modalEl.querySelectorAll('button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])');
          if (focusable.length > 0) {
            focusable[0].focus();
          }
        }, 50);
      }
    }
  };

  window.popActiveModal = function() {
    if (window._activeModalStack.length === 0) return null;
    const top = window._activeModalStack.pop();
    if (top && typeof top.closeFn === 'function') {
      try { top.closeFn(); } catch(e) {}
    }
    if (top && top.prevFocus && typeof top.prevFocus.focus === 'function') {
      try { top.prevFocus.focus(); } catch(e) {}
    }
    if (window._activeModalStack.length === 0) {
      if (typeof document !== 'undefined' && document.body && document.body.style) {
        document.body.style.overflow = '';
      }
    }
    return top;
  };

  window.removeActiveModal = function(modalId) {
    const idx = window._activeModalStack.findIndex(m => m.id === modalId);
    if (idx !== -1) {
      const item = window._activeModalStack.splice(idx, 1)[0];
      if (item && item.prevFocus && typeof item.prevFocus.focus === 'function') {
        try { item.prevFocus.focus(); } catch(e) {}
      }
    }
    if (window._activeModalStack.length === 0) {
      if (typeof document !== 'undefined' && document.body && document.body.style) {
        document.body.style.overflow = '';
      }
    }
  };

  // [v13.2] 휴대폰 뒤로가기(안드로이드 뒤로 버튼·아이폰 밀어서 뒤로)로 열린 창을 닫음
  //  - 창을 열 때 방문 기록에 한 칸을 더해 두고, 뒤로가기가 오면 화면 대신 창을 닫는다
  (function () {
    let skipNextPop = false, closingByPop = false, pendingBack = null;
    const stack = () => window._activeModalStack || [];
    const isOpen = (id) => stack().some(m => m.id === id);
    function backIfOnModalEntry(id) {
      if (pendingBack) return;
      pendingBack = id;
      setTimeout(function () {       // 창을 닫자마자 다른 화면으로 이동했으면(검색 결과 등) 그대로 둔다
        const want = pendingBack; pendingBack = null;
        if (history.state && history.state.cnModal === want) { skipNextPop = true; history.back(); }
      }, 0);
    }
    const origPush = window.pushActiveModal, origRemove = window.removeActiveModal, origPop = window.popActiveModal;
    window.pushActiveModal = function (modalId, closeFn) {
      const wasOpen = isOpen(modalId);
      origPush(modalId, closeFn);
      if (!wasOpen) { try { history.pushState({ cnModal: modalId }, '', location.href); } catch (e) {} }
    };
    window.removeActiveModal = function (modalId) {
      const wasOpen = isOpen(modalId);
      origRemove(modalId);
      if (wasOpen && !closingByPop) backIfOnModalEntry(modalId);
    };
    window.popActiveModal = function () {
      const top = stack()[stack().length - 1];
      const r = origPop();
      if (top && !closingByPop) backIfOnModalEntry(top.id);
      return r;
    };
    window.addEventListener('popstate', function (e) {
      if (skipNextPop) { skipNextPop = false; return; }
      if (stack().length) {
        closingByPop = true;
        try { origPop(); } finally { closingByPop = false; }
        return;
      }
      if (e.state && e.state.cnModal) history.back();   // 이미 닫힌 창의 기록 칸은 건너뜀
    });
  })();

  // Centralized keyboard controller for active modal stack (Capture Phase)
  window.addEventListener('keydown', function(e) {
    if (e.key === 'Escape' || e.keyCode === 27) {
      if (window._activeModalStack.length > 0) {
        e.preventDefault();
        e.stopPropagation();
        e.stopImmediatePropagation();
        window.popActiveModal();
        return;
      }
      // Fallback: check visible modals in ALL_MODAL_HANDLERS
      const visibleHandler = ALL_MODAL_HANDLERS.find(h => {
        const el = document.getElementById(h.id);
        return el && !el.classList.contains('hidden');
      });
      if (visibleHandler && typeof visibleHandler.close === 'function') {
        e.preventDefault();
        visibleHandler.close();
      }
    }
  }, true);

  // [v13.1] 수식 변환: 지금 보이는 화면만, 이미 바꾼 수식은 건너뜀 (숨긴 화면 14개를 매번 다시 훑지 않아 휴대폰에서 빠름)
  const CN_MATH_OPTS = {
    delimiters: [
      { left: '$$', right: '$$', display: true },
      { left: '$', right: '$', display: false },
      { left: '\\(', right: '\\)', display: false },
      { left: '\\[', right: '\\]', display: true }
    ],
    throwOnError: false,
    ignoredTags: ['script', 'noscript', 'style', 'textarea', 'pre', 'code', 'input'],
    ignoredClasses: ['katex']
  };
  const CN_VIEW_IDS = ['home-hero-container', 'dept-detail-view', 'beam-detail-view'];
  function cnIsOffView(el) {
    // 숨긴 화면·닫힌 창은 건너뜀 (열리거나 누르는 순간 다시 변환)
    return el.classList.contains('hidden') && (el.tagName === 'SECTION' || CN_VIEW_IDS.indexOf(el.id) >= 0 || getComputedStyle(el).display === 'none');
  }
  function cnMathRoots() {
    const roots = [];
    (function walk(parent) {
      for (const el of parent.children) {
        if (cnIsOffView(el)) continue;
        if (el.querySelector('section.hidden, #home-hero-container.hidden, #dept-detail-view.hidden, #beam-detail-view.hidden')) walk(el);
        else roots.push(el);
      }
    })(document.body);
    return roots;
  }
  function renderAllMath(root) {
    if (typeof renderMathInElement !== 'function') return;
    const roots = (root && root.nodeType === 1) ? [root] : cnMathRoots();
    roots.forEach(function (el) {
      try { renderMathInElement(el, CN_MATH_OPTS); } catch (e) { console.warn('KaTeX notice:', e); }
    });
  }
  // 펼치기·창 열기·새 문제처럼 화면 이동 없이 새로 보이게 된 수식도 바꿈 (변화가 멈춘 뒤 한 번, 보이는 부분만)
  let cnMathTimer = 0;
  function cnScheduleMath() { clearTimeout(cnMathTimer); cnMathTimer = setTimeout(renderAllMath, 150); }
  document.addEventListener('toggle', cnScheduleMath, true);
  if ('MutationObserver' in window) {
    const hasTeX = (t) => !!t && (t.indexOf('$') >= 0 || t.indexOf('\\(') >= 0 || t.indexOf('\\[') >= 0);
    const cls = (v) => ' ' + (v || '') + ' ';
    // 새로 보이게 된 경우(숨김 해제·펼침·활성화)나 수식 글자가 새로 들어온 경우에만 다시 변환 (가만히 있을 때는 일하지 않음)
    new MutationObserver(function (list) {
      for (const m of list) {
        const el = m.target;
        if (m.type === 'childList') {
          for (const n of m.addedNodes) {
            if (hasTeX(n.textContent) && !(el.closest && el.closest('.katex'))) { cnScheduleMath(); return; }
          }
        } else if (m.attributeName === 'class') {
          const was = cls(m.oldValue), now = cls(el.getAttribute('class'));
          if ((was.indexOf(' hidden ') >= 0 && now.indexOf(' hidden ') < 0) || (was.indexOf(' is-active ') < 0 && now.indexOf(' is-active ') >= 0)) { cnScheduleMath(); return; }
        } else if (m.attributeName === 'hidden') {
          if (m.oldValue !== null && !el.hasAttribute('hidden')) { cnScheduleMath(); return; }
        } else if (m.attributeName === 'open') {
          if (m.oldValue === null && el.hasAttribute('open')) { cnScheduleMath(); return; }
        } else if (m.attributeName === 'style') {
          if (/display:\s*none/.test(m.oldValue || '') && el.style.display !== 'none') { cnScheduleMath(); return; }
        }
      }
    }).observe(document.documentElement, { subtree: true, childList: true, attributes: true, attributeOldValue: true, attributeFilter: ['class', 'hidden', 'open', 'style'] });
  }
  window.renderAllMath = renderAllMath;
  document.addEventListener('DOMContentLoaded', renderAllMath);
  window.addEventListener('load', renderAllMath);

  // [v8.1 INITIALIZATION] Calculation tools and Math rendering on load
  document.addEventListener('DOMContentLoaded', function() {
    if (typeof calculateCivilPePlan === 'function') calculateCivilPePlan();
    if (typeof calculateDisposableIncome === 'function') calculateDisposableIncome();
    if (typeof renderAllMath === 'function') renderAllMath();
  });

    window.setPresetPeScores = function setPresetPeScores(s1, s2, s3, s4, s5, s6) {
    if (document.getElementById('pe-sub1')) document.getElementById('pe-sub1').value = s1;
    if (document.getElementById('pe-sub2')) document.getElementById('pe-sub2').value = s2;
    if (document.getElementById('pe-sub3')) document.getElementById('pe-sub3').value = s3;
    if (document.getElementById('pe-sub4')) document.getElementById('pe-sub4').value = s4;
    if (document.getElementById('pe-sub5')) document.getElementById('pe-sub5').value = s5;
    if (document.getElementById('pe-sub6')) document.getElementById('pe-sub6').value = s6;
    calculateCivilPePlan();
  }


  // =========================================================================
  // [v20 STUB] CPM 실습 기능 제거에 따른 하위 호환 안전 스텁
  // =========================================================================
  window.resetCpmForm = function() {};
  window.openCpmModal = function() {};
  window.closeCpmModal = function() {};
  window.restoreCpmDraft = function() {};
  window.saveCpmDraft = function() {};
  window.handleCpmInputChange = function() {};
  window.checkCpmAnswers = function() {};



  // [v9.2 NEW] 화면 내 세련된 토스트 알림
  function showToast(message, type) {
    if (typeof document === 'undefined') return;
    type = type || 'info';
    let container = document.getElementById('global-toast-container');
    if (!container && document.body && typeof document.body.appendChild === 'function') {
      container = document.createElement('div');
      container.id = 'global-toast-container';
      container.className = 'fixed bottom-5 left-4 right-4 sm:left-auto sm:right-5 z-[9999] flex flex-col gap-2 max-w-[92vw] sm:max-w-sm pointer-events-none items-center sm:items-end';
      document.body.appendChild(container);
    }
    if (!container || typeof container.appendChild !== 'function') return;
    const toast = document.createElement('div');
    const bgClass = type === 'success' ? 'bg-emerald-600 text-white' : type === 'warning' ? 'bg-amber-600 text-white' : 'bg-ink-850 text-white';
    toast.className = 'pointer-events-auto px-4 py-3 rounded-2xl shadow-xl text-xs sm:text-sm font-bold transition-all duration-300 transform opacity-0 translate-y-2 flex items-center gap-2.5 border border-white/10 ' + bgClass;
    toast.innerHTML = message;
    container.appendChild(toast);
    if (typeof requestAnimationFrame === 'function') {
      requestAnimationFrame(function() {
        if (toast.classList && typeof toast.classList.remove === 'function') {
          toast.classList.remove('opacity-0', 'translate-y-2');
        }
      });
    }
    setTimeout(function() {
      if (toast.classList && typeof toast.classList.add === 'function') {
        toast.classList.add('opacity-0', 'translate-y-2');
      }
      setTimeout(function() {
        if (typeof toast.remove === 'function') toast.remove();
      }, 300);
    }, 3200);
  }
  window.showToast = showToast;

  // [v9.2 NEW] 내 기록 모달 제어
  function openMyRecordsModal() {
    const mobileNav = document.getElementById('mobileNav');
    if (mobileNav) mobileNav.classList.add('hidden');
    const modal = document.getElementById('my-records-modal');
    if (!modal) return;
    window._lastActiveElement = document.activeElement;
    updateMyRecordsModalData();
    modal.classList.remove('hidden');
    document.body.style.overflow = 'hidden';
    if (typeof window.pushActiveModal === 'function') {
      window.pushActiveModal('my-records-modal', closeMyRecordsModal);
    }
    setTimeout(function() {
      const title = modal.querySelector('h2');
      if (title) {
        title.setAttribute('tabindex', '-1');
        title.focus();
      }
    }, 50);
  }
  
  // [v9.3 NEW] 공용 PC 대응 내 기록 안전 삭제 (DOM·메모리·저장소 완전 초기화)
  window.clearAppUserData = function() {
    if (confirm('⚠️ 이 브라우저에 저장된 내 학습·스펙·계획 기록을 모두 삭제하시겠습니까?\n\n공용 PC 이용 후 개인 기록 보호를 위해 권장되며, 삭제 후에는 복원할 수 없습니다. (필요 시 먼저 파일로 저장해 두세요)')) {
      window._isAppResetting = true;
      try {
        // 1. 전공 실습 및 설문 DOM/메모리 초기화 (v21: CPM DOM 정리 완료)
        safeStorage.removeItem('civil_nav_cpm_draft');

        if (typeof window.resetBeamSolver === 'function') {
          window.resetBeamSolver();
        }

        if (typeof window.resetQuiz === 'function') {
          window.resetQuiz();
        }

        // 2. 스펙 체크박스 및 드롭다운 초기화
        const specCheckboxes = document.querySelectorAll('.spec-chk');
        if (specCheckboxes && specCheckboxes.forEach) specCheckboxes.forEach(c => { c.checked = false; });
        
        const selAdd = document.getElementById('sel_add_license');
        if (selAdd) selAdd.value = 'none';
        const selHist = document.getElementById('sel_history');
        if (selHist) selHist.value = 'none';
        const selCe = document.getElementById('sel_civil_eng_state');
        if (selCe) selCe.value = 'none';
        const selSafe = document.getElementById('sel_safety_type');
        if (selSafe) selSafe.value = 'none';
        const selCom = document.getElementById('sel_com');
        if (selCom) selCom.value = 'none';
        const selTargetComp = document.getElementById('target_company_selector');
        if (selTargetComp) selTargetComp.value = 'ex_corp';
        window.currentSpecTrack = 'all';
        window.currentCivilSubTrack = 'nat_9';

        // 3. 플래너 DOM 입력값 초기화
        const planCheckboxes = document.querySelectorAll('.plan-chk');
        if (planCheckboxes && planCheckboxes.forEach) planCheckboxes.forEach(c => { c.checked = false; });
        const planMemos = document.querySelectorAll('.plan-memo-input');
        if (planMemos && planMemos.forEach) planMemos.forEach(m => { m.value = ''; });

        // 4. 피드백 폼 DOM 초기화
        const fbContent = document.getElementById('feedback-content');
        if (fbContent) fbContent.value = '';
        const fbSender = document.getElementById('feedback-sender');
        if (fbSender) fbSender.value = '';

        // 5. 로컬스토리지 완전 삭제
        safeStorage.clear();

        // 6. 점수 재계산 및 UI 동기화 (재설정 중 자동 저장 차단)
        if (typeof window.calculateScore === 'function') window.calculateScore();
        if (typeof window.renderPlannerChecklist === 'function') window.renderPlannerChecklist();
        if (typeof window.updateHeroResumeStatus === 'function') window.updateHeroResumeStatus();
        if (typeof window.updateStorageStatusIndicator === 'function') window.updateStorageStatusIndicator();
        if (typeof window.updateMyRecordsModalData === 'function') window.updateMyRecordsModalData();
      } finally {
        window._isAppResetting = false;
      }

      if (typeof window.showToast === 'function') {
        showToast('🗑️ 내 기록이 모두 안전하게 삭제되었습니다.', 'info');
      } else {
        alert('내 기록이 모두 안전하게 삭제되었습니다.');
      }
      closeMyRecordsModal();
    }
  };

  // [v9.7 REDESIGNED] 생활 속 토목 알아보기 모달 제어 & 타겟 카드 포커스
  function openCivilIntroModal(focusCardId) {
    const modal = document.getElementById('civil-intro-modal');
    if (!modal) return;
    window._lastActiveElement = document.activeElement;
    modal.classList.remove('hidden');
    document.body.style.overflow = 'hidden';
    if (typeof window.pushActiveModal === 'function') {
      window.pushActiveModal('civil-intro-modal', closeCivilIntroModal);
    }

    const targetId = focusCardId || window._lastIntroCardId;
    if (targetId) {
      setTimeout(function() {
        const card = document.getElementById(targetId);
        if (card) {
          card.scrollIntoView({ behavior: 'smooth', block: targetId === 'intro-sec-major-choice' ? 'start' : 'center' });
          card.classList.add('ring-2', 'ring-brand-500', 'ring-offset-2');
          setTimeout(function() {
            card.classList.remove('ring-2', 'ring-brand-500', 'ring-offset-2');
          }, 1800);
          const focusable = card.querySelector('button, a, summary, [tabindex="0"]');
          if (focusable) focusable.focus();
        }
      }, 100);
    } else {
      setTimeout(function() {
        const title = modal.querySelector('h2');
        if (title) {
          title.setAttribute('tabindex', '-1');
          title.focus();
        }
      }, 50);
    }
  }
  window.openCivilIntroModal = openCivilIntroModal;

  function closeCivilIntroModal() {
    const modal = document.getElementById('civil-intro-modal');
    if (!modal) return;
    modal.classList.add('hidden');
    if (typeof window.removeActiveModal === 'function') {
      window.removeActiveModal('civil-intro-modal');
    }
    if (!window._activeModalStack || window._activeModalStack.length === 0) {
      document.body.style.overflow = '';
    }
    if (window._lastActiveElement && typeof window._lastActiveElement.focus === 'function') {
      window._lastActiveElement.focus();
    }
  }
  window.closeCivilIntroModal = closeCivilIntroModal;

  // [v9.7 NEW] 생활 속 토목 -> 부서 상세 직무 모달 연계 & 복귀 네비게이션
  function openDetailFromIntro(deptId, cardId) {
    window._returnToCivilIntro = true;
    window._lastIntroCardId = cardId || null;
    if (typeof window.closeCivilIntroModal === 'function') {
      window.closeCivilIntroModal();
    }
    if (typeof window.openDetailModal === 'function') {
      window.openDetailModal(deptId);
    }
  }
  window.openDetailFromIntro = openDetailFromIntro;

  function returnToCivilIntroModal() {
    const targetCardId = window._lastIntroCardId;
    window._returnToCivilIntro = false;
    if (typeof window.closeDetailModal === 'function') {
      window.closeDetailModal();
    }
    if (typeof window.openCivilIntroModal === 'function') {
      window.openCivilIntroModal(targetCardId);
    }
  }
  window.returnToCivilIntroModal = returnToCivilIntroModal;

  // [v9.3 NEW] 인라인 용어 설명 토글
  function toggleGlossary(id) {
    const el = document.getElementById(id);
    if (!el) return;
    el.classList.toggle('hidden');
  }
  window.toggleGlossary = toggleGlossary;

  window.openMyRecordsModal = openMyRecordsModal;

  function closeMyRecordsModal() {
    const modal = document.getElementById('my-records-modal');
    if (!modal) return;
    modal.classList.add('hidden');
    if (typeof window.removeActiveModal === 'function') {
      window.removeActiveModal('my-records-modal');
    }
    if (!window._activeModalStack || window._activeModalStack.length === 0) {
      document.body.style.overflow = '';
    }
    if (window._lastActiveElement && typeof window._lastActiveElement.focus === 'function') {
      window._lastActiveElement.focus();
    }
  }
  window.closeMyRecordsModal = closeMyRecordsModal;

  function updateMyRecordsModalData() {
    const safeStorage = (typeof window !== 'undefined' && window.safeStorage) ? window.safeStorage : safeStorage;
    const escapeHtml = (typeof window !== 'undefined' && typeof window.escapeHtml === 'function') ? window.escapeHtml : function(s) { return String(s || '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#039;'); };
    // 1. 집중 과제 & 준비 계획 요약
    const focusSumEl = document.getElementById('my-records-focus-summary');
    if (focusSumEl) {
      const activeTrack = safeStorage.getItem('civil_nav_active_planner_track') || (window.currentPlannerTrack || 'con');
      const trackNameMap = {
        con: '시공사 준비 계획',
        eng: '설계사 준비 계획',
        pub: '공기업·공무원 계획',
        cm: 'CM·감리 준비 계획',
        pivot: '신산업 피보팅 계획'
      };
      const activeTrackName = trackNameMap[activeTrack] || '선택 진로 계획';

      const ALL_TRACKS = ['con', 'eng', 'pub', 'cm', 'pivot'];
      let allTracksDone = 0;
      let allTracksFocusTotal = 0;
      let allTracksFocusDone = 0;
      let activeTrackDone = 0;
      let activeTrackFocusTotal = 0;
      let activeTrackFocusDone = 0;

      ALL_TRACKS.forEach(tr => {
        const data = (typeof PLANNER_DATA !== 'undefined' && PLANNER_DATA[tr]) ? PLANNER_DATA[tr] : null;
        for (let p = 1; p <= 3; p++) {
          const pList = (data && data['p' + p]) ? data['p' + p] : [];
          for (let i = 0; i < (pList.length || 3); i++) {
            const taskItem = pList[i];
            const taskId = (typeof taskItem === 'object' && taskItem.id) ? taskItem.id : (tr + '_p' + p + '_' + i);
            const state = (typeof getPlannerTaskState === 'function') ? getPlannerTaskState(taskId) : {
              isChecked: safeStorage.getItem('civil_nav_plan_task_' + taskId) === 'true',
              isFocus: safeStorage.getItem('civil_nav_focus_task_' + taskId) === 'true'
            };
            if (state.isChecked) allTracksDone++;
            if (state.isFocus) {
              allTracksFocusTotal++;
              if (state.isChecked) allTracksFocusDone++;
            }
            if (tr === activeTrack) {
              if (state.isChecked) activeTrackDone++;
              if (state.isFocus) {
                activeTrackFocusTotal++;
                if (state.isChecked) activeTrackFocusDone++;
              }
            }
          }
        }
      });

      let customTotal = 0;
      let customDone = 0;
      let customFocusTotal = 0;
      let customFocusDone = 0;
      try {
        const customItems = JSON.parse(safeStorage.getItem('civil_nav_planner_custom') || '[]');
        if (Array.isArray(customItems)) {
          customTotal = customItems.length;
          customItems.forEach(it => {
            if (it.done) customDone++;
            if (it.star) {
              customFocusTotal++;
              if (it.done) customFocusDone++;
            }
          });
        }
      } catch(e) {}

      const totalFocusCount = allTracksFocusTotal + customFocusTotal;
      const totalFocusDone = allTracksFocusDone + customFocusDone;

      let summaryHtml = '';
      if (totalFocusCount > 0) {
        summaryHtml = '<div class="flex items-center justify-between text-xs sm:text-sm font-bold text-amber-900 mb-1">' +
          '<span>이번 주 집중 과제: ' + totalFocusCount + '개 중 ' + totalFocusDone + '개 완료</span>' +
          '<span class="text-xs font-normal text-amber-700">' + (totalFocusDone === totalFocusCount ? '🎉 모두 완료!' : (totalFocusCount - totalFocusDone) + '개 남음') + '</span>' +
        '</div>' +
        '<div class="text-2xs sm:text-xs text-ink-600 font-medium">' +
          '[' + activeTrackName + ' ' + activeTrackDone + '/9 완료' + (customTotal > 0 ? ' · 맞춤 ' + customDone + '/' + customTotal + ' 완료' : '') + '] ' +
          '매주 1~3개의 집중 과제를 완료하며 꾸준히 실행력을 높여보세요.' +
        '</div>';
      } else {
        summaryHtml = '<div class="text-xs sm:text-sm font-bold text-ink-900 mb-1">' +
          '<span>[' + activeTrackName + '] 전체 9개 실행 과제 중 ' + activeTrackDone + '개 완료</span>' +
          (customTotal > 0 ? '<span class="text-xs font-normal text-ink-500 ml-1.5">(맞춤 ' + customDone + '/' + customTotal + ')</span>' : '') +
        '</div>' +
        '<div class="text-2xs sm:text-xs text-ink-500 font-medium">' +
          '아직 이번 주 집중 과제가 지정되지 않았습니다. 플래너에서 별표(⭐)를 눌러 등록해보세요.' +
        '</div>';
      }

      focusSumEl.innerHTML = summaryHtml;
    }

    // 2. 기사 실기 풀이 기록 요약
    const examSumEl = document.getElementById('my-records-exam-summary');
    if (examSumEl) {
      const progress = (typeof getPracProgress === 'function') ? getPracProgress() : {};
      const wrongs = (typeof getPracWrongs === 'function') ? getPracWrongs() : [];
      const reviewTags = (typeof getPracReviewTags === 'function') ? getPracReviewTags() : [];

      let solvedCount = 0;
      let correctCount = 0;
      for (const qId in progress) {
        if (progress[qId] && progress[qId].solved && (typeof QUESTION_MAP === 'undefined' || QUESTION_MAP[qId])) {
          solvedCount++;
          if (progress[qId].isCorrect) correctCount++;
        }
      }

      const totalCount = (typeof PRACTICAL_EXAM_DB !== 'undefined' && Array.isArray(PRACTICAL_EXAM_DB)) ? PRACTICAL_EXAM_DB.length : 347;
      const rate = solvedCount > 0 ? Math.round((correctCount / solvedCount) * 100) : 0;

      if (solvedCount > 0) {
        examSumEl.innerHTML = '<span class="text-brand-700 font-bold">' + solvedCount + ' / ' + totalCount + '문항 풀이</span> · ' +
          '정답률 <span class="text-emerald-700 font-bold">' + rate + '%</span> · ' +
          '오답 <span class="text-rose-600 font-bold">' + wrongs.length + '개</span> · ' +
          '헷갈림 <span class="text-indigo-600 font-bold">' + reviewTags.length + '개</span>';
      } else {
        examSumEl.innerText = '0 / ' + totalCount + '문항 풀이 · 아직 실기 문제를 풀지 않았습니다. 오늘 10제로 가볍게 시작해보세요.';
      }
    }

    const calcSumEl = document.getElementById('my-records-calc-summary');
    if (calcSumEl && window.cnCalc && typeof window.cnCalc.summary === 'function') {
      const cs = window.cnCalc.summary();
      calcSumEl.innerHTML = cs.solved ? ('계산문제 <span class="text-brand-700 font-bold">' + cs.solved + '문제</span> · 정답 ' + cs.correct + '개 · 다시 풀 문제 <span class="text-rose-600 font-bold">' + cs.wrongs + '개</span>') : '계산문제 ' + cs.types + '개 유형 · 아직 풀지 않았습니다.';
    }

    // 3. 관심 직무 보관함
    const bmContainer = document.getElementById('my-records-bookmarks-container');
    let bookmarkedList = [];
    try {
      bookmarkedList = JSON.parse(safeStorage.getItem('civil_nav_bookmarked_jobs') || '[]');
      bookmarkedList = window.cnArr(bookmarkedList);
    } catch (e) {
      bookmarkedList = [];
    }

    if (bmContainer) {
      if (bookmarkedList.length === 0) {
        bmContainer.innerHTML = '<div class="flex items-center justify-between gap-3 w-full">' +
          '<div class="flex items-center gap-3">' +
            '<span class="text-2xl">🔖</span>' +
            '<div>' +
              '<div class="font-bold text-sm text-ink-900">관심 직무 보관함 (0개)</div>' +
              '<div id="my-records-bookmarks-summary" class="text-xs text-ink-600 mt-0.5">저장된 관심 직무가 없습니다. 부서 상세 보기에서 별표(⭐)를 눌러 저장하세요.</div>' +
            '</div>' +
          '</div>' +
          '<a href="#/careers" onclick="closeMyRecordsModal()" class="shrink-0 px-3 py-1.5 rounded-xl bg-white hover:bg-ink-50 border border-ink-200 text-ink-800 text-xs font-bold transition cursor-pointer">' +
            '직무 둘러보기' +
          '</a>' +
        '</div>';
      } else {
        let itemsHtml = '';
        bookmarkedList.forEach(b => {
          itemsHtml += '<div class="flex flex-col sm:flex-row sm:items-center justify-between gap-2 p-2.5 rounded-xl bg-white border border-ink-100 shadow-2xs">' +
            '<div class="flex items-center gap-2">' +
              '<span class="px-2 py-0.5 rounded bg-amber-50 text-amber-700 font-extrabold text-2xs border border-amber-200/60">관심</span>' +
              '<span class="font-extrabold text-xs sm:text-sm text-ink-900">' + escapeHtml(b.name) + '</span>' +
              '<span class="text-3xs text-ink-400 font-mono">(' + escapeHtml(b.savedAt || '') + ')</span>' +
            '</div>' +
            '<div class="flex items-center gap-1.5 self-end sm:self-auto">' +
              '<button type="button" onclick="closeMyRecordsModal(); openDetailModal(\'' + escapeHtml(b.id) + '\');" class="px-2.5 py-1 rounded-lg bg-ink-50 hover:bg-ink-100 text-ink-800 text-2xs font-bold transition border border-ink-200 cursor-pointer" title="상세 정보 열기">' +
                '<i class="fa-solid fa-circle-info text-ink-500"></i> 상세 보기' +
              '</button>' +
              '<button type="button" onclick="openCustomVSWithDept(\'' + escapeHtml(b.id) + '\');" class="px-2.5 py-1 rounded-lg bg-brand-50 hover:bg-brand-100 text-brand-700 text-2xs font-bold transition border border-brand-200 cursor-pointer" title="대표 직무와 1:1 비교">' +
                '<i class="fa-solid fa-code-compare text-brand-500"></i> 비교에 담기' +
              '</button>' +
              '<button type="button" onclick="removeJobBookmarkFromModal(\'' + escapeHtml(b.id) + '\');" class="px-2 py-1 rounded-lg hover:bg-rose-50 text-ink-400 hover:text-rose-600 text-2xs font-medium transition cursor-pointer" title="보관함에서 삭제">' +
                '<i class="fa-solid fa-trash-can"></i>' +
              '</button>' +
            '</div>' +
          '</div>';
        });

        bmContainer.innerHTML = '<div class="w-full">' +
          '<div class="flex items-center justify-between gap-3 mb-2">' +
            '<div class="flex items-center gap-2">' +
              '<span class="text-xl">🔖</span>' +
              '<span class="font-bold text-sm text-ink-900">관심 직무 보관함 (' + bookmarkedList.length + '개)</span>' +
            '</div>' +
            '<a href="#/careers" onclick="closeMyRecordsModal()" class="shrink-0 px-2.5 py-1 rounded-lg bg-white hover:bg-ink-50 border border-ink-200 text-ink-800 text-2xs font-bold transition cursor-pointer">' +
              '+ 더 둘러보기' +
            '</a>' +
          '</div>' +
          '<div id="my-records-bookmarks-summary" class="text-2xs text-ink-500 mb-2 font-medium">저장한 관심 직무를 바로 확인하거나 대표 진로와 1:1로 비교해보세요.</div>' +
          '<div class="space-y-1.5 mt-2">' + itemsHtml + '</div>' +
        '</div>';
      }
    }

    // 4. 퀴즈 요약
    const quizSumEl = document.getElementById('my-records-quiz-summary');
    if (quizSumEl) {
      const isCompleted = safeStorage.getItem('civil_quiz_completed') === 'true';
      const rawAns = safeStorage.getItem('civil_quiz_answers');
      let ansCount = 0;
      if (rawAns) {
        try {
          const parsed = JSON.parse(rawAns);
          if (parsed && typeof parsed === 'object') {
            ansCount = Object.keys(parsed).length;
          }
        } catch(e) {}
      }

      if (isCompleted || ansCount >= 12) {
        quizSumEl.innerHTML = '<span class="text-emerald-700 font-bold">진로 설문: 12문항 완료</span> · 추천 결과 보기';
      } else if (ansCount > 0) {
        quizSumEl.innerHTML = '<span class="text-amber-700 font-bold">진로 설문: 12문항 중 ' + ansCount + '문항 작성</span> · 이어서 하기';
      } else {
        quizSumEl.innerText = '진로 설문: 미시작 · 12문항 퀴즈로 나만의 추천 진로를 찾아보세요.';
      }
    }
  }
  window.updateMyRecordsModalData = updateMyRecordsModalData;
  window.updateMyRecordsModal = updateMyRecordsModalData;

  function removeJobBookmarkFromModal(deptId) {
    const saveFn = (typeof saveJobBookmark === 'function') ? saveJobBookmark : ((typeof window !== 'undefined') ? window.saveJobBookmark : null);
    if (typeof saveFn === 'function') {
      saveFn(deptId, '');
    }
    updateMyRecordsModalData();
  }
  window.removeJobBookmarkFromModal = removeJobBookmarkFromModal;

  function openCustomVSWithDept(deptId) {
    if (typeof closeMyRecordsModal === 'function') {
      closeMyRecordsModal();
    }
    const openVSFn = (typeof openVSModal === 'function') ? openVSModal : ((typeof window !== 'undefined') ? window.openVSModal : null);
    if (typeof openVSFn === 'function') {
      openVSFn('custom');
      
      const DEPT_TO_VS_KEY = {
        'bridge_struct': 'str',
        'road_main': 'road',
        'rail_airport': 'road',
        'tunnel_underground': 'geo',
        'geotech_soil': 'geo',
        'geotech_underground_safety': 'safe',
        'water_river': 'water',
        'water_supply': 'water'
      };

      const vsKey = DEPT_TO_VS_KEY[deptId] || ((typeof CAREER_PROFILES !== 'undefined' && CAREER_PROFILES[deptId]) ? deptId : 'eng');
      const counterpart = (vsKey === 'con') ? 'eng' : 'con';
      
      if (typeof window.renderCustomVS === 'function') {
        window.renderCustomVS(vsKey, counterpart);
      }
      
      const selA = document.getElementById('custom-vs-select-a');
      if (selA) selA.value = vsKey;
      const selB = document.getElementById('custom-vs-select-b');
      if (selB) selB.value = counterpart;
    }
  }
  window.openCustomVSWithDept = openCustomVSWithDept;

  // [v9.2 NEW] 시작 가이드 모달 제어
  function openUsageGuideModal() {
    const modal = document.getElementById('usage-guide-modal');
    if (!modal) return;
    window._lastActiveElement = document.activeElement;
    modal.classList.remove('hidden');
    document.body.style.overflow = 'hidden';
    if (typeof window.pushActiveModal === 'function') {
      window.pushActiveModal('usage-guide-modal', closeUsageGuideModal);
    }
    setTimeout(function() {
      const title = modal.querySelector('h2');
      if (title) {
        title.setAttribute('tabindex', '-1');
        title.focus();
      }
    }, 50);
  }
  window.openUsageGuideModal = openUsageGuideModal;

  function closeUsageGuideModal() {
    const modal = document.getElementById('usage-guide-modal');
    if (!modal) return;
    modal.classList.add('hidden');
    if (typeof window.removeActiveModal === 'function') {
      window.removeActiveModal('usage-guide-modal');
    }
    if (!window._activeModalStack || window._activeModalStack.length === 0) {
      document.body.style.overflow = '';
    }
    if (window._lastActiveElement && typeof window._lastActiveElement.focus === 'function') {
      window._lastActiveElement.focus();
    }
  }
  window.closeUsageGuideModal = closeUsageGuideModal;

// =============================================================================
// [v9.8 Institutional Review Ready] 외부 평가 및 오류 제보 모달 제어
// =============================================================================

// [운영자 연락처 단일 관리 상수] 이메일 주소 변경 시 아래 상수의 값만 수정하면 모든 화면 및 메일 기능에 반영됩니다.
const OPERATOR_FEEDBACK_EMAIL = 'llok024@naver.com';
window.OPERATOR_FEEDBACK_EMAIL = OPERATOR_FEEDBACK_EMAIL;

function openFeedbackModal() {
  const modal = document.getElementById('feedback-modal');
  if (!modal) return;

  const emailEl = document.getElementById('feedback-operator-email-text');
  if (emailEl) {
    emailEl.textContent = OPERATOR_FEEDBACK_EMAIL;
  }

  const urlEl = document.getElementById('feedback-meta-url');
  if (urlEl) {
    // 로컬 파일 경로(file:///...)는 절대 포함하지 않고, 현재 라우트 해시만 안전하게 표시
    urlEl.textContent = window.location.hash || '#/';
  }

  const uaEl = document.getElementById('feedback-meta-ua');
  if (uaEl && typeof navigator !== 'undefined') {
    uaEl.textContent = (navigator.platform || '기기') + ' | ' + (navigator.userAgent ? navigator.userAgent.substring(0, 60) : '') + '...';
  }

  const statusMsg = document.getElementById('feedback-status-msg');
  if (statusMsg) {
    statusMsg.className = 'hidden';
    statusMsg.textContent = '';
  }

  if (typeof openModal === 'function') {
    openModal('feedback-modal', closeFeedbackModal);
  } else {
    modal.classList.remove('hidden');
    if (typeof window.pushActiveModal === 'function') {
      window.pushActiveModal('feedback-modal', closeFeedbackModal);
    }
  }
}
window.openFeedbackModal = openFeedbackModal;

// 실기 문항별 '답이 이상해요' 제보: 제보 창을 열고 문항 정보를 미리 채움
window.reportPracticalQuestion = function(qId) {
  const q = (window.QUESTION_MAP || {})[qId];
  openFeedbackModal();
  const ctx = document.getElementById('feedback-context');
  if (ctx) ctx.value = '토목기사 실기 문항 오류';
  const ta = document.getElementById('feedback-content');
  if (ta && q) {
    ta.value = '[실기 ' + q.rawId + '번] ' + (q.title || '') + '\n문제점: ';
    setTimeout(() => { try { ta.focus(); ta.setSelectionRange(ta.value.length, ta.value.length); } catch (e) {} }, 80);
  }
};

// [v13.4] 선배 취업 후기 보내기: 제보 창을 열고 후기 항목을 미리 채움
window.sendSeniorStory = function() {
  openFeedbackModal();
  const ctx = document.getElementById('feedback-context');
  if (ctx) ctx.value = '선배 취업 후기 보내기';
  const ta = document.getElementById('feedback-content');
  if (ta && !ta.value.trim()) {
    ta.value = '[선배 취업 후기]\n학년별 타임라인: \n지원한 곳과 결과: \n서류에 쓴 핵심 경험: \n면접에서 받은 질문: \n다시 준비한다면 바꿀 3가지: \n입사 뒤 돌아보니(학교에서 배운 것 중 쓴 것·못 쓴 것): ';
    setTimeout(() => { try { ta.focus(); ta.setSelectionRange(17, 17); } catch (e) {} }, 80);
  }
};

function closeFeedbackModal() {
  if (typeof closeModal === 'function') {
    closeModal('feedback-modal');
  } else {
    const modal = document.getElementById('feedback-modal');
    if (modal) modal.classList.add('hidden');
    if (typeof window.removeActiveModal === 'function') {
      window.removeActiveModal('feedback-modal');
    }
  }
}
window.closeFeedbackModal = closeFeedbackModal;

function copyTextFallback(text) {
  try {
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.style.position = 'fixed';
    ta.style.left = '-9999px';
    document.body.appendChild(ta);
    ta.focus();
    ta.select();
    const successful = document.execCommand('copy');
    document.body.removeChild(ta);
    return successful;
  } catch (err) {
    return false;
  }
}

// 운영자 이메일 주소 클립보드 복사
window.copyOperatorEmail = function() {
  const email = OPERATOR_FEEDBACK_EMAIL;
  function onSuccess() {
    const btnLabel = document.getElementById('btn-copy-email-label');
    if (btnLabel) {
      const orig = btnLabel.textContent;
      btnLabel.textContent = '✓ 복사 완료!';
      setTimeout(() => { btnLabel.textContent = orig; }, 2000);
    }
    if (typeof showToast === 'function') {
      showToast('📋 운영자 이메일 주소가 복사되었습니다: ' + email, 'success');
    }
  }
  function onFailure() {
    if (typeof showToast === 'function') {
      showToast('⚠️ 이메일 주소 복사 실패: ' + email, 'warn');
    }
  }

  if (typeof navigator !== 'undefined' && navigator.clipboard && navigator.clipboard.writeText) {
    navigator.clipboard.writeText(email).then(onSuccess).catch(() => {
      if (copyTextFallback(email)) onSuccess(); else onFailure();
    });
  } else if (copyTextFallback(email)) {
    onSuccess();
  } else {
    onFailure();
  }
};

// 제보 데이터 추출 헬퍼 (로컬 파일 전체 경로는 절대 포함하지 않음)
function getFeedbackPayload() {
  const ctxEl = document.getElementById('feedback-context');
  const contentEl = document.getElementById('feedback-content');
  const senderEl = document.getElementById('feedback-sender');

  const content = contentEl ? contentEl.value.trim() : '';
  const context = ctxEl ? ctxEl.value : '기타 제안 및 검토 의견';
  const sender = (senderEl && senderEl.value.trim()) ? senderEl.value.trim() : '익명(미입력)';
  // 로컬 파일 경로(file:///...)를 제외한 라우트 해시만 안전하게 기록
  const route = window.location.hash || '#/';
  const version = 'v10.0';
  const time = new Date().toLocaleString('ko-KR');

  return { content, context, sender, route, url: route, version, time };
}

// 브라우저 로컬 백업 보관 헬퍼
function saveFeedbackBackup(payload) {
  try {
    const safeStorage = (typeof window !== 'undefined' && window.safeStorage) ? window.safeStorage : null;
    if (safeStorage) {
      let list = JSON.parse(safeStorage.getItem('civil_nav_feedbacks') || '[]');
      list = window.cnArr(list);
      list.unshift(payload);
      safeStorage.setItem('civil_nav_feedbacks', JSON.stringify(list.slice(0, 20)));
    }
  } catch (e) {}
}

// 1. 주요 액션: 메일 앱으로 보내기 (mailto 링크 기반)
window.sendFeedbackViaMailApp = function() {
  const payload = getFeedbackPayload();
  const statusMsg = document.getElementById('feedback-status-msg');
  const contentEl = document.getElementById('feedback-content');

  // 빈 내용 유효성 검사
  if (!payload.content) {
    if (statusMsg) {
      statusMsg.className = 'p-3 rounded-xl bg-rose-50 text-rose-800 border border-rose-200 text-xs font-bold block';
      statusMsg.innerHTML = '⚠️ 불편했던 점이나 수정해야 할 내용을 입력해 주세요.';
    }
    if (contentEl) contentEl.focus();
    if (typeof showToast === 'function') showToast('⚠️ 제보 내용을 입력해 주세요.', 'warn');
    return;
  }

  saveFeedbackBackup(payload);

  const subject = `[Civil Navigator 제보] ${payload.context}`;
  const body = [
    `[Civil Navigator ${payload.version} 불편한 점 / 정보 오류 제보]`,
    ``,
    `1. 작업 상황: ${payload.context}`,
    `2. 제보자: ${payload.sender}`,
    `3. 현재 화면: ${payload.route}`,
    `4. 자료 버전: ${payload.version}`,
    `5. 제보 일시: ${payload.time}`,
    ``,
    `--------------------------------------------------`,
    `[제보 내용]`,
    payload.content,
    `--------------------------------------------------`,
    ``,
    `※ 본 메일은 Civil Navigator 가이드맵 제보 창구에서 작성창을 호출하여 전송됩니다.`
  ].join('\r\n');

  const mailtoUrl = `mailto:${OPERATOR_FEEDBACK_EMAIL}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;

  // 메일 작성창 호출 (mailto 링크 트리거)
  try {
    const link = document.createElement('a');
    link.href = mailtoUrl;
    link.style.display = 'none';
    document.body.appendChild(link);
    link.click();
    setTimeout(() => {
      if (link.parentNode) link.parentNode.removeChild(link);
    }, 300);
  } catch (err) {
    window.location.href = mailtoUrl;
  }

  // 안내 메시지 렌더링 헬퍼
  function renderSendStatus(copyState) {
    if (!statusMsg) return;
    statusMsg.className = 'p-3.5 rounded-xl bg-brand-50 text-brand-900 border border-brand-200 text-xs font-medium space-y-1.5 block';

    let extraTip = '';
    if (copyState === 'success') {
      extraTip = '<div class="pt-1 text-[11.5px] text-amber-800 font-bold">⚠️ 제보 내용이 길어 일부 메일 앱에서 내용이 잘릴 수 있어 전체 내용이 클립보드에 복사되었습니다. 메일 작성창 본문에서 붙여넣기(Ctrl+V)로 확인해 주세요.</div>';
    } else if (copyState === 'failure') {
      extraTip = '<div class="pt-1 text-[11.5px] text-amber-800 font-bold">⚠️ 제보 내용이 길어 일부 메일 앱에서 내용이 잘릴 수 있습니다. 클립보드 자동 복사에 실패했으니 아래 [제보 내용 복사] 버튼을 눌러 본문에 붙여넣어 주세요.</div>';
    }

    statusMsg.innerHTML = '<div class="font-bold flex items-center gap-1.5 text-brand-700"><i class="fa-solid fa-paper-plane text-sm"></i><span>📬 메일 작성창 열기를 요청했습니다.</span></div>' +
      '<div>창이 열리면 <strong>[보내기]를 눌러주세요.</strong> 열리지 않으면 아래 <strong>[제보 내용 복사]</strong>를 눌러 이메일로 보내주세요.</div>' +
      extraTip;
  }

  // URL 길이 초과(일부 메일 앱의 2000자 제한) 대비 클립보드 보존 처리
  const isLongContent = mailtoUrl.length > 1800;
  if (isLongContent) {
    const copyText = [
      `[Civil Navigator ${payload.version} 제보]`,
      `- 수신: ${OPERATOR_FEEDBACK_EMAIL}`,
      `- 작업 상황: ${payload.context}`,
      `- 제보자: ${payload.sender}`,
      `- 현재 화면: ${payload.route}`,
      `- 자료 버전: ${payload.version}`,
      `- 작성 일시: ${payload.time}`,
      ``,
      `[제보 내용]`,
      payload.content
    ].join('\n');

    // 비동기 복사 수행 및 성공/실패 여부를 정확히 판별하여 상태 메시지 반영
    if (typeof navigator !== 'undefined' && navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(copyText)
        .then(() => { renderSendStatus('success'); })
        .catch(() => {
          if (copyTextFallback(copyText)) {
            renderSendStatus('success');
          } else {
            renderSendStatus('failure');
          }
        });
    } else if (copyTextFallback(copyText)) {
      renderSendStatus('success');
    } else {
      renderSendStatus('failure');
    }
  } else {
    renderSendStatus('none');
  }

  if (typeof showToast === 'function') {
    showToast('📬 메일 작성창 열기를 요청했습니다. 창이 열리면 [보내기]를 눌러주세요.', 'info');
  }

  // 요구사항 7: 작성창을 열거나 복사한 뒤에도 제보창을 자동으로 닫거나 입력 내용을 지우지 않음!
};

// 2. 보조 액션: 제보 내용 복사 (클립보드)
window.copyFeedbackContent = function() {
  const payload = getFeedbackPayload();
  const statusMsg = document.getElementById('feedback-status-msg');
  const contentEl = document.getElementById('feedback-content');

  // 빈 내용 유효성 검사
  if (!payload.content) {
    if (statusMsg) {
      statusMsg.className = 'p-3 rounded-xl bg-rose-50 text-rose-800 border border-rose-200 text-xs font-bold block';
      statusMsg.innerHTML = '⚠️ 복사할 제보 내용을 먼저 입력해 주세요.';
    }
    if (contentEl) contentEl.focus();
    if (typeof showToast === 'function') showToast('⚠️ 제보 내용을 입력해 주세요.', 'warn');
    return;
  }

  saveFeedbackBackup(payload);

  const copyText = [
    `[Civil Navigator ${payload.version} 제보]`,
    `- 수신: ${OPERATOR_FEEDBACK_EMAIL}`,
    `- 작업 상황: ${payload.context}`,
    `- 제보자: ${payload.sender}`,
    `- 현재 화면: ${payload.route}`,
    `- 자료 버전: ${payload.version}`,
    `- 작성 일시: ${payload.time}`,
    ``,
    `[제보 내용]`,
    payload.content
  ].join('\n');

  function handleCopySuccess() {
    if (statusMsg) {
      const escapeHtml = (typeof window.escapeHtml === 'function') ? window.escapeHtml : (s) => String(s || '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
      statusMsg.className = 'p-3.5 rounded-xl bg-emerald-50 text-emerald-950 border border-emerald-300 text-xs font-medium space-y-1 block';
      statusMsg.innerHTML = '<div class="font-bold flex items-center gap-1.5 text-emerald-800"><i class="fa-solid fa-clipboard-check text-sm"></i><span>📋 제보 내용이 클립보드에 복사되었습니다!</span></div>' +
        '<div>사용하시는 이메일 서비스(네이버, Gmail 등)에서 수신자(<strong>' + escapeHtml(OPERATOR_FEEDBACK_EMAIL) + '</strong>)로 붙여넣어 전송해 주세요.</div>';
    }
    if (typeof showToast === 'function') {
      showToast('📋 제보 내용이 클립보드에 복사되었습니다.', 'success');
    }
    // 요구사항 7: 모달을 자동으로 닫거나 입력창을 지우지 않음!
  }

  function handleCopyFailure() {
    if (statusMsg) {
      const escapeHtml = (typeof window.escapeHtml === 'function') ? window.escapeHtml : (s) => String(s || '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
      statusMsg.className = 'p-3.5 rounded-xl bg-amber-50 text-amber-950 border border-amber-300 text-xs font-medium space-y-1 block';
      statusMsg.innerHTML = '<div class="font-bold text-amber-900">⚠️ 클립보드 자동 복사에 실패했습니다.</div>' +
        '<div>입력창의 제보 내용을 직접 드래그하여 복사한 후, 운영자 이메일(<strong>' + escapeHtml(OPERATOR_FEEDBACK_EMAIL) + '</strong>)로 보내주세요.</div>';
    }
    if (typeof showToast === 'function') {
      showToast('⚠️ 클립보드 복사 실패: 내용을 직접 복사해 주세요.', 'warn');
    }
  }

  if (typeof navigator !== 'undefined' && navigator.clipboard && navigator.clipboard.writeText) {
    navigator.clipboard.writeText(copyText)
      .then(handleCopySuccess)
      .catch(function() {
        if (copyTextFallback(copyText)) handleCopySuccess(); else handleCopyFailure();
      });
  } else if (copyTextFallback(copyText)) {
    handleCopySuccess();
  } else {
    handleCopyFailure();
  }
};

// 기존 함수명 호환성 유지
function submitFeedback() {
  const meta = { version: 'v10.0' };
  return window.sendFeedbackViaMailApp();
}
window.submitFeedback = submitFeedback;



// =============================================================================
// [6대 분야별 포트폴리오 과제 상세 설명서 모달 & 데이터]
// =============================================================================
const PORTFOLIO_TASK_DATA = {
  structures: {
    id: 'structures',
    field: '구조공학',
    badgeClass: 'bg-indigo-50 text-indigo-700 border-indigo-200/70',
    shortTitle: '단순보 해석 결과 비교',
    fullTitle: '단순보 손계산 vs MIDAS 모델링 부재력 검증서',
    courses: ['정역학', '재료역학', '구조역학', '철근콘크리트(RC)공학'],
    courseLink: '지점 반력 계산, 모멘트면적법 처짐 유도, 단면2차모멘트 산정 및 KDS 14 20 00 강도설계법 단면 검토 연계',
    taskDesc: '등분포하중 단순보의 반력·모멘트·처짐을 직접 손계산하고 1D 보요소 전산해석(MIDAS Civil / 단순보 실습기) 결과와 비교하여 오차 발생 원인(비균열 탄성 I_g vs 균열 유효단면 I_e 등)을 분석합니다.',
    conditionsHtml: `
      <div><strong>설계 조건:</strong> 경간 길이 $L = 6.0\\text{ m}$, 등분포하중 $w = 20.0\\text{ kN/m}$, 콘크리트 탄성계수 $E_c = 25,000\\text{ MPa}$, 단면 폭 $b = 300\\text{ mm}$, 높이 $h = 500\\text{ mm}$</div>
      <div class="pt-2 border-t border-slate-200">
        <strong class="block mb-1 text-indigo-950 font-bold">핵심 손계산 산식 및 검산 이론치:</strong>
        <ul class="list-disc list-inside space-y-1">
          <li>지점 반력: $R_A = R_B = \\frac{wL}{2} = \\frac{20 \\times 6}{2} = \\mathbf{60.0\\text{ kN}}$</li>
          <li>중앙 최대 휨모멘트: $M_{\\max} = \\frac{wL^2}{8} = \\frac{20 \\times 6^2}{8} = \\mathbf{90.0\\text{ kN}\\cdot\\text{m}}$</li>
          <li>단면 2차 모멘트: $I = \\frac{bh^3}{12} = \\frac{0.3 \\times 0.5^3}{12} = 3.125 \\times 10^{-3}\\text{ m}^4$</li>
          <li>휨강성: $EI = 2.5 \\times 10^7 \\times 3.125 \\times 10^{-3} = 78,125\\text{ kN}\\cdot\\text{m}^2$</li>
          <li>중앙 최대 처짐: $\\delta_{\\max} = \\frac{5wL^4}{384EI} = \\frac{5 \\times 20 \\times 6^4}{384 \\times 78,125} = \\mathbf{4.32\\text{ mm}}$</li>
          <li>KDS 14 20 30 사용성 처짐 검토: $\\Delta_{\\text{limit}} = \\frac{L}{250} = 24.0\\text{ mm} \\implies \\delta_{\\max} \\le \\Delta_{\\text{limit}}$ (만족)</li>
        </ul>
      </div>
    `,
    deliverableHtml: `
      <ul class="list-disc list-inside space-y-1">
        <li><strong>A4 1쪽 표준 구성:</strong> ① 과제 개요 &rarr; ② 손계산 수식 &rarr; ③ MIDAS/실습기 부재력도 캡처 &rarr; ④ 오차율 비교표 &rarr; ⑤ 공학적 고찰</li>
        <li><strong>오차율 분석 핵심:</strong> 전산해석 요소 분할수(Mesh) 영향, 전단변형 고려 여부(Timoshenko vs Euler-Bernoulli), 유효단면2차모멘트($I_e$) 차이 명시</li>
      </ul>
    `,
    careerHtml: `
      <div><strong>주요 진출처:</strong> 종합엔지니어링 설계사 구조부, 국토안전관리원, 한국시설안전공단, 시공사 기술연구소</div>
      <div class="mt-1"><strong>기술면접 포인트:</strong> "소프트웨어 해석 결과를 무조건 맹신하지 않고, 수계산 평형방정식($\\Sigma V = 0, \\Sigma M = 0$)으로 1차 타당성을 먼저 검증해 본 경험"을 차별화 포인트로 제시하세요.</div>
    `,
    hasLab: true,
    labLabel: '📐 단순보 탄성해석 실습 시작'
  },
  geotech: {
    id: 'geotech',
    field: '지반공학',
    badgeClass: 'bg-amber-50 text-amber-800 border-amber-200/70',
    shortTitle: '압밀침하량 산정',
    fullTitle: '테르자기 1차원 최종 압밀침하량(Sc) 산정서',
    courses: ['토질역학', '기초공학', '암반공학', '지반설계'],
    courseLink: '실내 토질시험(체분석, 액·소성한계, 표준압밀시험 e-log p, 직접전단) 결과 해석 및 테르자기 1차원 압밀 침하 공식 유도',
    taskDesc: '정규압밀 점토층에 상재하중(성토 등)이 재하될 때의 1차원 최종 1차 압밀침하량(Sc)을 수기 계산하고, 지중응력 증분 계산 및 압밀 거동을 검증합니다.',
    conditionsHtml: `
      <div><strong>설계 조건 (정규압밀 점토층):</strong></div>
      <ul class="list-disc list-inside space-y-0.5 mt-1">
        <li>점토층 두께: $H = 8.0\\text{ m}$</li>
        <li>초기 공극비: $e_0 = 1.15$</li>
        <li>압축지수: $C_c = 0.45$</li>
        <li>점토층 중앙 초기 유효상재응력: $\\sigma'_{v0} = p_0 = 60.0\\text{ kPa}$</li>
        <li>성토 하중에 따른 지중응력 증분: $\\Delta\\sigma' = \\Delta p = 50.0\\text{ kPa}$</li>
      </ul>
      <div class="pt-2 border-t border-slate-200">
        <strong class="block mb-1 text-amber-950 font-bold">최종 1차 압밀침하량 산정식 및 풀이:</strong>
        <div class="p-2.5 rounded-xl bg-white border border-slate-200 font-mono text-center my-1.5 text-xs sm:text-sm">
          $$S_c = \\frac{C_c \\cdot H}{1 + e_0} \\log_{10}\\left(\\frac{\\sigma'_{v0} + \\Delta\\sigma'}{\\sigma'_{v0}}\\right)$$
        </div>
        <div>대입 계산: $S_c = \\frac{0.45 \\times 8.0}{1 + 1.15} \\times \\log_{10}\\left(\\frac{60 + 50}{60}\\right) = \\frac{3.6}{2.15} \\times \\log_{10}(1.833) = 1.6744 \\times 0.2632 \\approx 0.4408\\text{ m} \\approx \\mathbf{44.1\\text{ cm}}$</div>
      </div>
    `,
    deliverableHtml: `
      <ul class="list-disc list-inside space-y-1">
        <li><strong>A4 1쪽 표준 구성:</strong> ① 대상 지층 단면도 &rarr; ② e-log p 압밀시험 곡선 &rarr; ③ 층분할 유효응력 분포도 &rarr; ④ 침하량 수기 산출식 &rarr; ⑤ 연약지반 대책 제언</li>
        <li><strong>작성 팁:</strong> 과압밀비(OCR)에 따른 과압밀 점토($\\sigma'_p > \\sigma'_{v0}$)일 때의 재압축지수($C_r$) 적용 조건 분기 메모 병기</li>
      </ul>
    `,
    careerHtml: `
      <div><strong>주요 진출처:</strong> 종합설계사 지반·터널부, 연약지반 개량 전문기업, 한국도로공사·LH 토목지반직, 지반안전진단원</div>
      <div class="mt-1"><strong>기술면접 포인트:</strong> "시간 경과에 따른 압밀도($U\\%$)와 압밀계수($C_v$), 샌드드레인·PVD 배수재 적용을 통한 침하 촉진 원리" 연계 답변 준비</div>
    `,
    hasLab: false
  },
  water: {
    id: 'water',
    field: '수자원',
    badgeClass: 'bg-teal-50 text-teal-800 border-teal-200/70',
    shortTitle: '홍수량과 통수능 검토',
    fullTitle: '합리식 소유역 홍수량 산정 및 매닝 공식 통수능 검토서',
    courses: ['수리학', '수문학', '상하수도공학', '하천공학'],
    courseLink: 'IDF 강우강도 곡선, 도달시간(Tc = t_i + t_t), 합리식(Q = CIA), 개수로 균일류 매닝(Manning) 공식',
    taskDesc: '50년 빈도 확률강우강도를 적용하여 소유역 첨두홍수량을 산정하고, 하류 콘크리트 수로 단면의 통수능 및 법정 여유고(Freeboard) 충족 여부를 검토합니다.',
    conditionsHtml: `
      <div><strong>설계 조건:</strong></div>
      <ul class="list-disc list-inside space-y-0.5 mt-1">
        <li>유역면적: $A = 1.8\\text{ km}^2 (= 180\\text{ ha})$</li>
        <li>유출계수: $C = 0.65$</li>
        <li>50년 빈도 강우강도: $I = 92\\text{ mm/hr}$</li>
        <li>수로 조건: 콘크리트 사각수로 폭 $B = 3.5\\text{ m}$, 수심 $h = 2.0\\text{ m}$, 경사 $S = 0.002$, 조도계수 $n = 0.015$</li>
      </ul>
      <div class="pt-2 border-t border-slate-200">
        <strong class="block mb-1 text-teal-950 font-bold">1) 합리식 첨두홍수량 산정 (단위계 환산 주의):</strong>
        <div class="p-2.5 rounded-xl bg-teal-50/70 border border-teal-200 text-xs space-y-1">
          <div>• $A$가 $\\text{km}^2$ 단위일 때: $Q = \\frac{1}{3.6}CIA \\approx 0.2778 CIA$</div>
          <div>• 대입: $Q = 0.2778 \\times 0.65 \\times 92 \\times 1.8 \\approx \\mathbf{29.9\\text{ m}^3/\\text{s}}$</div>
          <div class="text-ink-500 text-[11.5px]">※ $A$를 $\\text{ha}$ 단위로 넣을 경우 $Q = \\frac{1}{360}CIA = \\frac{1}{360} \\times 0.65 \\times 92 \\times 180 \\approx 29.9\\text{ m}^3/\\text{s}$ (단위 혼용 시 100배 오차 $0.299\\text{ m}^3/\\text{s}$ 방지 필수)</div>
        </div>
        <strong class="block mt-2 mb-1 text-teal-950 font-bold">2) 매닝 공식 통수능 ($Q_c$) 및 여유고 판정:</strong>
        <div>• 통수단면적: $A_c = 3.5 \\times 2.0 = 7.0\\text{ m}^2$, 윤변 $P = 3.5 + 2(2.0) = 7.5\\text{ m}$ &rarr; 경심 $R = 7.0 / 7.5 \\approx 0.933\\text{ m}$</div>
        <div>• 평균유속: $V = \\frac{1}{0.015} \\times (0.933)^{2/3} \\times (0.002)^{1/2} \\approx 2.85\\text{ m/s}$ &rarr; 통수능: $Q_c = A_c \\cdot V \\approx \\mathbf{19.95\\text{ m}^3/\\text{s}}$</div>
        <div class="text-rose-700 font-semibold mt-1">⚠️ 통수능 부족 ($Q_c = 19.95 < Q = 29.9$) &rarr; 수로 폭 확대 또는 통수단면 재검토 필요성 제시</div>
      </div>
    `,
    deliverableHtml: `
      <ul class="list-disc list-inside space-y-1">
        <li><strong>A4 1쪽 표준 구성:</strong> ① 소유역 분할도 &rarr; ② 유달시간 및 강우강도 산정표 &rarr; ③ 첨두유출량 계산식 &rarr; ④ H-Q 통수능 곡선 &rarr; ⑤ 단면 조정안</li>
        <li><strong>작성 팁:</strong> 하천설계기준(KDS 51 00 00)에 따른 유량 규모별 최소 여유고(0.6m~1.0m) 기준 비교표 포함</li>
      </ul>
    `,
    careerHtml: `
      <div><strong>주요 진출처:</strong> 한국수자원공사(K-water), 한국농어촌공사, 종합설계사 수자원부·방재부, 유역환경청</div>
      <div class="mt-1"><strong>기술면접 포인트:</strong> "기후변화에 따른 설계빈도 상향(30년 &rarr; 50/100년)과 극한 강우 시 도시 침수 방지를 위한 저류지·투수포장(LID) 연계 대책" 설명</div>
    `,
    hasLab: false
  },
  highway: {
    id: 'highway',
    field: '도로·교통',
    badgeClass: 'bg-blue-50 text-blue-800 border-blue-200/70',
    shortTitle: '도로 선형 설계',
    fullTitle: '도로 평면·종단 선형(완화곡선) 제원 산출 및 작도 리포트',
    courses: ['측량학', '도로공학', 'CAD/GIS', '교통공학'],
    courseLink: '단곡선 및 클로소이드(Clothoid) 완화곡선 수학적 제원 산출, 편경사 접속설치, 종단곡선, 양단면평균법 토공량',
    taskDesc: '설계속도 기준 최소 곡선반경(R) 및 완화곡선장(L)을 산출하고, AutoCAD로 도로 중심선형 제원과 종평면 종단곡선을 작도합니다.',
    conditionsHtml: `
      <div><strong>설계 조건:</strong></div>
      <ul class="list-disc list-inside space-y-0.5 mt-1">
        <li>설계속도: $V = 80\\text{ km/h}$ (지방지역 일반도로 2차로)</li>
        <li>교각 (Intersection Angle): $IA = 42^\\circ$</li>
        <li>최대 편경사: $e_{\\max} = 6.0\\%$, 노면 횡단경사 $i = 2.0\\%$</li>
        <li>규정 최소 곡선반경: $R = 350\\text{ m}$ (도로의 구조·시설 기준에 관한 규칙 준용)</li>
        <li>완화곡선 매개변수: $A = \\sqrt{R \\cdot L}$</li>
      </ul>
      <div class="pt-2 border-t border-slate-200">
        <strong class="block mb-1 text-blue-950 font-bold">핵심 제원 산출식:</strong>
        <ul class="list-disc list-inside space-y-1">
          <li>곡선길이: $CL = R \\cdot IA = 350 \\times \\left(42 \\times \\frac{\\pi}{180}\\right) \\approx \\mathbf{256.56\\text{ m}}$</li>
          <li>접선길이: $TL = R \\cdot \\tan\\left(\\frac{IA}{2}\\right) = 350 \\times \\tan(21^\\circ) \\approx 350 \\times 0.3839 \\approx \\mathbf{134.35\\text{ m}}$</li>
          <li>완화곡선 최소길이: $L_{\\min} = \\frac{V^3}{46.7 \\cdot R} - 1.27 \\cdot \\frac{V \\cdot i}{e_{\\max}} \\approx \\mathbf{60.0\\text{ m}}$ 이상 확보</li>
        </ul>
      </div>
    `,
    deliverableHtml: `
      <ul class="list-disc list-inside space-y-1">
        <li><strong>A4 1쪽 표준 구성:</strong> ① 평면 선형 제원표(BC, MC, EC, A, R, L) &rarr; ② 편경사 접속설치도(그라디언트) &rarr; ③ AutoCAD 종평면도 캡처 &rarr; ④ 토적곡선(Mass-Curve) 개요</li>
        <li><strong>작성 팁:</strong> 운전자 시거(Stopping Sight Distance) 확보 여부와 곡선부 확폭(Widening) 계산식 병기</li>
      </ul>
    `,
    careerHtml: `
      <div><strong>주요 진출처:</strong> 한국도로공사, 국가철도공단, 종합설계사 도로공항부·철도부, 교통영향평가 엔지니어링</div>
      <div class="mt-1"><strong>기술면접 포인트:</strong> "선형 연속성과 복합곡선 지양 원칙, 절토부·성토부 토량 균형을 맞추는 경제적 종단 설계 노하우" 어필</div>
    `,
    hasLab: false
  },
  material: {
    id: 'material',
    field: '시공·품질',
    badgeClass: 'bg-rose-50 text-rose-800 border-rose-200/70',
    shortTitle: '콘크리트 배합설계',
    fullTitle: '콘크리트 시방·현장 배합설계 및 골재 입도 수정 계산서',
    courses: ['토목시공학', '콘크리트공학', '건설재료학', '건설품질관리'],
    courseLink: '물-결합재비(W/B), 잔골재율(S/a), 공기량 보정, 골재 표면수율·흡수율 보정 환산 수계산',
    taskDesc: '설계기준압축강도(fck)에 따른 시방배합표를 작성하고, 현장 골재의 실제 표면수율을 반영하여 시방배합을 현장배합으로 환산 보정합니다.',
    conditionsHtml: `
      <div><strong>설계 조건:</strong></div>
      <ul class="list-disc list-inside space-y-0.5 mt-1">
        <li>설계기준강도: $f_{ck} = 24\\text{ MPa}$ (목표 배합강도 $f_{cr} = 24 + 1.34s = 28\\text{ MPa}$)</li>
        <li>슬럼프: $150\\text{ mm}$, 공기량: $4.5\\%$</li>
        <li>골재: 굵은골재 최대치수 $G_{\\max} = 25\\text{ mm}$</li>
        <li>기준 시방배합 (1㎥ 당): 물 $W=175\\text{kg}$, 시멘트 $C=350\\text{kg}$ ($W/C=50\\%$), 잔골재 $S=760\\text{kg}$, 굵은골재 $G=1,020\\text{kg}$</li>
        <li>현장 골재 수분: 잔골재 표면수율 $+3.0\\%$ (수분 과다), 굵은골재 흡수율 $+1.0\\%$ (기건 상태로 수분 흡수)</li>
      </ul>
      <div class="pt-2 border-t border-slate-200">
        <strong class="block mb-1 text-rose-950 font-bold">시방 &rarr; 현장 배합 보정 계산:</strong>
        <ul class="list-disc list-inside space-y-1">
          <li>잔골재 표면수량: $760 \\times (+0.03) = +22.8\\text{ kg}$ (물 방출)</li>
          <li>굵은골재 흡수수량: $1,020 \\times (-0.01) = -10.2\\text{ kg}$ (물 흡수)</li>
          <li>보정 단위수량: $W' = 175 - (22.8 - 10.2) = 175 - 12.6 = \\mathbf{162.4\\text{ kg/m}^3}$</li>
          <li>보정 잔골재량: $S' = 760 \\times 1.03 = \\mathbf{782.8\\text{ kg/m}^3}$</li>
          <li>보정 굵은골재량: $G' = 1,020 \\times 0.99 = \\mathbf{1,009.8\\text{ kg/m}^3}$</li>
        </ul>
      </div>
    `,
    deliverableHtml: `
      <ul class="list-disc list-inside space-y-1">
        <li><strong>A4 1쪽 표준 구성:</strong> ① 배합강도 결정 근거 &rarr; ② 시방배합표 &rarr; ③ 표면수율/흡수율 보정식 &rarr; ④ 현장배합표 &rarr; ⑤ 타설 전 품질 체크리스트</li>
        <li><strong>작성 팁:</strong> 레미콘 반입 시 필수 3대 시험(슬럼프, 공기량, 염화물량) 판정 기준 및 콜드조인트 방지 대책 포함</li>
      </ul>
    `,
    careerHtml: `
      <div><strong>주요 진출처:</strong> 대형 종합건설사 시공과·공무과·품질팀, 레미콘·혼화제 기술연구소, 감리 전문회사</div>
      <div class="mt-1"><strong>기술면접 포인트:</strong> "하절기 서중 콘크리트(수화열 균열) 및 동절기 한중 콘크리트(초기동해) 배합 관리 노하우" 설명</div>
    `,
    hasLab: false
  },
  cpm: {
    id: 'cpm',
    field: '사업관리',
    badgeClass: 'bg-emerald-50 text-emerald-800 border-emerald-200/70',
    shortTitle: 'CPM 공정표 작성',
    fullTitle: '교량 하부공 CPM 공정표 & Critical Path 공기 분석서',
    courses: ['공정관리', '건설계약 및 적산', '건설경제학(B/C)', '건설BIM'],
    courseLink: '화살선도(ADM)·전후선도(PDM) 네트워크 다이어그램, 일정계산(ES/EF/LS/LF), 여유시간(TF/FF/IF) 산출',
    taskDesc: '교량 하부공 6개 주공종 간 선후행 네트워크를 구성하고 결합점 일정과 여유시간을 계산하여, 주공정선(CP, 총공기 24일) 도출 및 공기 단축 대책을 엑셀·CAD·공정관리 도구 또는 직접 작도를 통해 자체 완성하는 포트폴리오 과제입니다.',
    conditionsHtml: `
      <div><strong>교량 하부공 6대 선후행 공종 및 소요일수:</strong></div>
      <ul class="list-disc list-inside space-y-0.5 mt-1 font-mono text-xs">
        <li>[A] 기초 터파기 (5일) &rarr; 선행 없음</li>
        <li>[B] 말뚝 두부정리 (4일) &rarr; 선행 [A]</li>
        <li>[C] 버림콘크리트 타설 (2일) &rarr; 선행 [A]</li>
        <li>[D] 기초 철근배근 (5일) &rarr; 선행 [B, C]</li>
        <li>[E] 교각 거푸집설치 (3일) &rarr; 선행 [D]</li>
        <li>[F] 교각 콘크리트타설 및 양생 (7일) &rarr; 선행 [E]</li>
      </ul>
      <div class="pt-2 border-t border-slate-200">
        <strong class="block mb-1 text-emerald-950 font-bold">네트워크 일정 계산 및 주공정선 (CP):</strong>
        <div class="p-2.5 rounded-xl bg-emerald-50/70 border border-emerald-200 text-xs space-y-1">
          <div>• 전진계산(Early): A(0~5) &rarr; B(5~9), C(5~7) &rarr; D(9~14) &rarr; E(14~17) &rarr; F(17~24)</div>
          <div>• 총공기: $\\mathbf{24\\text{일}}$</div>
          <div>• 주공정선(Critical Path): $\\mathbf{A \\rightarrow B \\rightarrow D \\rightarrow E \\rightarrow F}$ (모든 주공정 공종 $TF = 0$)</div>
          <div>• 비주공정 공종 [C]: 총여유 $TF = 9 - 7 = \\mathbf{2\\text{일}}$, 자유여유 $FF = 9 - 7 = \\mathbf{2\\text{일}}$</div>
        </div>
      </div>
    `,
    deliverableHtml: `
      <ul class="list-disc list-inside space-y-1">
        <li><strong>A4 1쪽 표준 구성:</strong> ① 공종 리스트 &rarr; ② 결합점 CPM 네트워크 도표 &rarr; ③ 일정 계산표(ES/EF/LS/LF/TF) &rarr; ④ 주공정선(CP) 분석 &rarr; ⑤ 지연 만회 크래싱(Crashing) 방안</li>
        <li><strong>작성 팁:</strong> 우기나 장비 고장으로 비주공정 C가 2일 지연되어도 전체 공기(24일)에는 영향이 없으나, 3일 지연 시 새로운 주공정선이 됨을 설명</li>
        <li class="text-ink-500 font-medium pt-1">※ 본 과제는 웹 실습기가 아닌 학생 본인이 스프레드시트(Excel)나 CAD, 또는 손작도를 활용해 직접 작성·제출하는 자율 과제입니다.</li>
      </ul>
    `,
    careerHtml: `
      <div><strong>주요 진출처:</strong> 대형 시공사 본사 공무팀·해외공무팀, CM 건설사업관리 전문기업, 발주처 공사관리관</div>
      <div class="mt-1"><strong>기술면접 포인트:</strong> "비용구배(Cost Slope)에 따른 최소 비용 공기 단축(Time-Cost Trade-off)과 지연배상금 리스크 관리 역량" 강조</div>
    `,
    hasLab: false
  }
};
window.PORTFOLIO_TASK_DATA = PORTFOLIO_TASK_DATA;

window.openPortfolioGuideModal = function(taskId) {
  const task = PORTFOLIO_TASK_DATA[taskId];
  if (!task) return;
  window._activePortfolioTaskId = taskId;

  const badgeEl = document.getElementById('portfolio-modal-badge');
  const titleEl = document.getElementById('portfolio-modal-title');
  const coursesEl = document.getElementById('portfolio-modal-courses');
  const courseLinkEl = document.getElementById('portfolio-modal-course-link');
  const taskDescEl = document.getElementById('portfolio-modal-task-desc');
  const conditionsEl = document.getElementById('portfolio-modal-conditions');
  const deliverableEl = document.getElementById('portfolio-modal-deliverable');
  const careerEl = document.getElementById('portfolio-modal-career');
  const actionGroupEl = document.getElementById('portfolio-modal-action-group');

  if (badgeEl) {
    badgeEl.textContent = task.field;
    badgeEl.className = 'px-2.5 py-0.5 rounded-lg text-xs font-semibold ' + task.badgeClass;
  }
  if (titleEl) {
    titleEl.innerHTML = task.shortTitle + ' <span class="text-xs font-normal text-ink-500 block sm:inline sm:ml-2">(' + task.fullTitle + ')</span>';
  }
  if (coursesEl) {
    coursesEl.innerHTML = task.courses.map(c => '<span class="px-2 py-0.5 rounded-md bg-white border border-ink-200 text-ink-700 text-xs font-medium">' + c + '</span>').join('');
  }
  if (courseLinkEl) courseLinkEl.textContent = task.courseLink;
  if (taskDescEl) taskDescEl.textContent = task.taskDesc;
  if (conditionsEl) conditionsEl.innerHTML = task.conditionsHtml;
  if (deliverableEl) deliverableEl.innerHTML = task.deliverableHtml;
  if (careerEl) careerEl.innerHTML = task.careerHtml;

  if (actionGroupEl) {
    let actionBtnHtml = '';
    if (task.hasLab) {
      if (task.id === 'structures') {
        actionBtnHtml = '<a href="#/learn/beam" onclick="closePortfolioGuideModal()" class="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs sm:text-sm font-semibold transition flex items-center gap-1.5 shadow-2xs"><span>' + task.labLabel + '</span><i class="fa-solid fa-arrow-right text-xs"></i></a>';
      }
    }
    actionBtnHtml += '<button type="button" onclick="closePortfolioGuideModal()" class="px-4 py-2 rounded-xl bg-ink-900 hover:bg-brand-600 text-white text-xs sm:text-sm font-semibold transition cursor-pointer">닫기</button>';
    actionGroupEl.innerHTML = actionBtnHtml;
  }

  if (typeof window.openModal === 'function') {
    window.openModal('portfolio-guide-modal', closePortfolioGuideModal);
  } else {
    const m = document.getElementById('portfolio-guide-modal');
    if (m) m.classList.remove('hidden');
  }

  // Render KaTeX formulas in modal
  if (typeof renderMathInElement === 'function') {
    const modalBody = document.getElementById('portfolio-modal-body');
    if (modalBody) {
      try {
        renderMathInElement(modalBody, {
          delimiters: [
            { left: '$$', right: '$$', display: true },
            { left: '$', right: '$', display: false }
          ],
          throwOnError: false
        });
      } catch (e) {}
    }
  }
};

window.closePortfolioGuideModal = function() {
  if (typeof window.closeModal === 'function') {
    window.closeModal('portfolio-guide-modal');
  } else {
    const m = document.getElementById('portfolio-guide-modal');
    if (m) m.classList.add('hidden');
  }
};

window.copyActivePortfolioTemplate = function() {
  const taskId = window._activePortfolioTaskId;
  const task = PORTFOLIO_TASK_DATA[taskId];
  if (!task) return;

  const tpl = `# [엔지니어링 포트폴리오 1쪽 검토서] ${task.fullTitle}
- 분야: ${task.field}
- 연계 교과목: ${task.courses.join(', ')}

## 1. 문제 정의 및 실습 목표
${task.taskDesc}

## 2. 기본 설계 조건
(부여된 하중·경간·단면 치수 및 KDS 설계기준)

## 3. 손계산 / 이론 유도 수식
(공학용 계산기를 활용한 단계별 수기 풀이 및 중간값 산출)

## 4. 소프트웨어 전산해석 및 오차 분석
(해석 모델링 부재력도 캡처 및 수계산 vs 전산치 오차율 비교표)

## 5. 결론 및 실무적 공학 고찰
(설계기준 부합 판정 및 현장 적용 시 리스크 저감 방안)
`;

  if (navigator.clipboard && navigator.clipboard.writeText) {
    navigator.clipboard.writeText(tpl).then(() => {
      if (typeof window.showQuickToast === 'function') {
        window.showQuickToast('📋 [' + task.shortTitle + '] A4 1쪽 과제 템플릿이 클립보드에 복사되었습니다.');
      } else {
        alert('📋 [' + task.shortTitle + '] 템플릿이 복사되었습니다.');
      }
    }).catch(() => {
      prompt('아래 템플릿을 복사하여 사용하세요:', tpl);
    });
  } else {
    prompt('아래 템플릿을 복사하여 사용하세요:', tpl);
  }
};

if (window.ALL_MODAL_HANDLERS && Array.isArray(window.ALL_MODAL_HANDLERS)) {
  window.ALL_MODAL_HANDLERS.push({
    id: 'portfolio-guide-modal',
    close: () => typeof closePortfolioGuideModal === 'function' && closePortfolioGuideModal()
  });
}










(function() {
  'use strict';

  function escapeHtml(str) {
    if (typeof str !== 'string') return String(str || '');
    return str
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#039;');
  }

  const safeStorage = window.safeStorage || {
    getItem(k) { try { return localStorage.getItem(k); } catch(e) { return null; } },
    setItem(k, v) { try { localStorage.setItem(k, v); } catch(e) {} },
    removeItem(k) { try { localStorage.removeItem(k); } catch(e) {} }
  };

  // State
  let currentMode = 'today10';
  let currentFilterType = 'all'; // 'all', 'desc', 'calc', 'cpm'
  let currentFreqThreshold = 1; // 1, 2, 3, 4
  let currentRoundFilter = 'all'; // 'all' or '26-2', etc.
  let currentSearchQuery = '';
  let activeQuestionList = [];
  let modeBaseQuestionList = []; // [v10.1 FIX] 모드별 원래 문제 목록 (검색 시 모드 범위 보존)
  let isPracticalSessionUnrecoverable = false;
  let currentCustomLabel = '';
  let currentCustomIds = [];
  window.getActiveQuestionList = function() { return activeQuestionList; };
  Object.defineProperty(window, 'activeQuestionList', {
    get: function() { return activeQuestionList; },
    set: function(v) { activeQuestionList = v; },
    configurable: true
  });
  let currentActiveIndex = 0;
  Object.defineProperty(window, 'currentActiveIndex', {
    get: function() { return currentActiveIndex; },
    set: function(v) { currentActiveIndex = v; },
    configurable: true
  });
  let isMatrixOpen = false;
  let isFilterOpen = false;
  let fontScale = 'base';
  let sessionReviewAttempted = {};
  let sessionRevealed = {};

  window.revealAnswerDirectly = function() {
  const item = activeQuestionList[currentActiveIndex];
  const q = (item && typeof item === 'object') ? item : QUESTION_MAP[item];
  if (!q) return;

  sessionRevealed[q.id] = true;
  renderCurrentPracticalQuestion();

  setTimeout(() => {
    const resEl = document.getElementById('prac-result-panel');
    if (resEl) {
      resEl.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }
  }, 50);
};

  // Local Date Formatting Helper (기기 현지 시간 기준 YYYY-MM-DD 변환)
  function formatLocalDateYMD(dateInput) {
    if (!dateInput) return null;
    let d;
    if (dateInput instanceof Date) {
      d = dateInput;
    } else if (typeof dateInput === 'number' || typeof dateInput === 'string') {
      d = new Date(dateInput);
    } else {
      return null;
    }
    if (isNaN(d.getTime())) return null; // 유효하지 않은 날짜 방어

    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return y + '-' + m + '-' + day;
  }

  // 오늘 날짜 반환 (기기 현지 시간 기준 YYYY-MM-DD, 인자 전달 시 해당 날짜 변환)
  function getLocalTodayYMD(optionalDate) {
    if (optionalDate) {
      return formatLocalDateYMD(optionalDate);
    }
    return formatLocalDateYMD(new Date());
  }

  window.formatLocalDateYMD = formatLocalDateYMD;
  window.getLocalTodayYMD = getLocalTodayYMD;

  // Safe Storage Helpers
  function getPracProgress() {
    try {
      const raw = safeStorage.getItem('civil_nav_prac_progress');
      return raw ? window.cnObj(JSON.parse(raw)) : {};
    } catch (e) {
      return {};
    }
  }

  function savePracProgress(prog) {
    try {
      safeStorage.setItem('civil_nav_prac_progress', JSON.stringify(prog));
    } catch (e) {}
  }

  function getPracWrongs() {
    try {
      const raw = safeStorage.getItem('civil_nav_prac_wrongs');
      const arr = raw ? JSON.parse(raw) : [];
      if (!Array.isArray(arr)) return [];
      return (typeof QUESTION_MAP !== 'undefined') ? arr.filter(id => QUESTION_MAP[id]) : arr;
    } catch (e) {
      return [];
    }
  }

  function savePracWrongs(wrongs) {
    try {
      safeStorage.setItem('civil_nav_prac_wrongs', JSON.stringify(wrongs));
    } catch (e) {}
  }

  // [v11.0 REVIEW LOOP] 3-state tagging: Confused / Review Questions
  function getPracReviewTags() {
    try {
      const raw = safeStorage.getItem('civil_nav_prac_review_tags');
      const arr = raw ? JSON.parse(raw) : [];
      if (!Array.isArray(arr)) return [];
      return (typeof QUESTION_MAP !== 'undefined') ? arr.filter(id => QUESTION_MAP[id]) : arr;
    } catch (e) {
      return [];
    }
  }

  function savePracReviewTags(tags) {
    try {
      safeStorage.setItem('civil_nav_prac_review_tags', JSON.stringify(tags));
    } catch (e) {}
  }

  function togglePracticalReviewTag(qId) {
  const reviewTags = getPracReviewTags();
  const idx = reviewTags.indexOf(qId);
  let isAdded = false;

  if (idx >= 0) {
    reviewTags.splice(idx, 1);
    isAdded = false;
  } else {
    reviewTags.push(qId);
    isAdded = true;
  }

  savePracReviewTags(reviewTags);
  renderCurrentPracticalQuestion();
  renderPracticalMatrix();
  updatePracticalStatsUI();

  if (typeof window.showQuickToast === 'function') {
    if (isAdded) {
      window.showQuickToast('[헷갈림 문제]로 등록되었습니다.');
    } else {
      window.showQuickToast('[헷갈림 문제]에서 해제되었습니다.');
    }
  }
}
  window.togglePracticalReviewTag = togglePracticalReviewTag;
  window.getPracReviewTags = getPracReviewTags;
  window.getPracWrongs = getPracWrongs;
  window.getPracProgress = getPracProgress;

  function getLastQuestionId() {
    return safeStorage.getItem('civil_nav_prac_last_id') || 'prac_maldda_001';
  }

  function setLastQuestionId(qId) {
    safeStorage.setItem('civil_nav_prac_last_id', qId);
  }

  // Drafts Management (작성 중 답안 임시 저장)
  function getPracDrafts() {
    try {
      const raw = safeStorage.getItem('civil_nav_prac_drafts');
      return raw ? window.cnObj(JSON.parse(raw)) : {};
    } catch (e) {
      return {};
    }
  }

  function savePracticalDraft(qId, val) {
    try {
      const drafts = getPracDrafts();
      if (val === null || val === undefined || val === '' || (typeof val === 'object' && Object.keys(val).length === 0)) {
        delete drafts[qId];
      } else {
        drafts[qId] = val;
      }
      safeStorage.setItem('civil_nav_prac_drafts', JSON.stringify(drafts));
      const statusEl = document.getElementById('prac-draft-status');
      if (statusEl) {
        statusEl.textContent = '작성 중인 내용이 임시 저장되었습니다.';
      }
    } catch (e) {}
  }

  function clearPracticalDraft(qId) {
    try {
      const drafts = getPracDrafts();
      if (drafts[qId]) {
        delete drafts[qId];
        safeStorage.setItem('civil_nav_prac_drafts', JSON.stringify(drafts));
      }
    } catch (e) {}
  }

  // Session State Persistence (모드 · 목록 · 위치 완전 복원)
  function savePracticalSession() {
    try {
      const sess = {
        mode: currentMode,
        filterType: currentFilterType,
        freqThreshold: currentFreqThreshold,
        roundFilter: currentRoundFilter,
        searchQuery: currentSearchQuery,
        modeBaseList: Array.isArray(modeBaseQuestionList) ? modeBaseQuestionList : null,
        activeList: activeQuestionList,
        activeIndex: currentActiveIndex,
        customLabel: currentCustomLabel,
        customIds: currentCustomIds,
        lastId: activeQuestionList[currentActiveIndex] || getLastQuestionId(),
        savedAt: Date.now()
      };
      safeStorage.setItem('civil_nav_prac_last_session', JSON.stringify(sess));
    } catch (e) {}
  }

  function resumePracticalSession(opts) {
    const isSilent = (opts && opts.silent === true);
    isPracticalSessionUnrecoverable = false;
    try {
      const raw = safeStorage.getItem('civil_nav_prac_last_session');
      if (raw) {
        const sess = JSON.parse(raw);
        if (sess && Array.isArray(sess.activeList)) {
          // [v14.0 FIX] 모드 및 회차 유효성 엄격 검증
          let targetMode = sess.mode || 'all';
          let targetRoundFilter = sess.roundFilter || 'all';
          if (targetMode === 'round') {
            if (!isValidPracticalRound(targetRoundFilter) || targetRoundFilter === 'all') {
              targetMode = 'all';
              targetRoundFilter = 'all';
            }
          }

          let targetFilterType = sess.filterType || 'all';
          let targetFreqThreshold = sess.freqThreshold || 1;
          let targetSearchQuery = (sess.searchQuery || '').trim();
          let targetBaseList = null;
          let targetActiveList = null;

          // [v14.0 FIX] 모드 기본 문제 목록 안전 복원 (이전 메모리 상태 격리)
          if (Array.isArray(sess.modeBaseList)) {
            // 현대 세션: modeBaseList가 저장되어 있음 (빈 배열 []도 유효한 상태로 보존)
            targetBaseList = sess.modeBaseList.filter(id => QUESTION_MAP[id]);
          } else if (!targetSearchQuery) {
            // 구버전 세션이지만 검색어가 없었던 경우: activeList 자체가 당시 모드의 전체 목록
            targetBaseList = sess.activeList.filter(id => QUESTION_MAP[id]);
          } else {
            // 구버전 세션이면서 검색어가 적용된 채 저장되어 modeBaseList가 누락된 경우
            if (targetMode === 'wrongs') {
              targetBaseList = getPracWrongs().filter(id => QUESTION_MAP[id]);
            } else if (targetMode === 'review') {
              targetBaseList = getPracReviewTags().filter(id => QUESTION_MAP[id]);
            } else if (targetMode === 'today10') {
              // today10 구버전 세션 복구 검증:
              // 임의로 이전 세션의 잘못된 목록이나 전체 347문제를 넣지 않고,
              // 같은 날짜의 civil_nav_prac_today_set과 대조 검증을 수행함
              let verifiedTodaySet = null;
              try {
                const savedDate = safeStorage.getItem('civil_nav_prac_today_date');
                const savedRaw = safeStorage.getItem('civil_nav_prac_today_set');
                const todayStr = getLocalTodayYMD();
                const sessionDateStr = sess.savedAt ? formatLocalDateYMD(sess.savedAt) : null;

                // [v14.1 FIX] 세션 저장일(sessionDateStr)이 유효하고 오늘 날짜(todayStr) 및 저장된 today_date와 모두 일치하는 경우만 인정
                // (날짜가 없거나 유효하지 않거나 전날 저장된 세션은 다른 날짜의 묶음을 복원 근거로 삼지 않음)
                const hasValidSessionDate = !!sessionDateStr;
                const isDateMatched = hasValidSessionDate && (sessionDateStr === todayStr) && (savedDate === todayStr) && (sessionDateStr === savedDate);
                if (isDateMatched && savedRaw) {
                  const parsed = JSON.parse(savedRaw);
                  if (Array.isArray(parsed) && parsed.length > 0) {
                    const parsedValid = parsed.filter(id => QUESTION_MAP[id]);
                    const actFiltered = sess.activeList.filter(id => QUESTION_MAP[id]);
                    // activeList의 문항들이 parsedValid의 부분집합인지 확인
                    const isSubset = actFiltered.length > 0 && actFiltered.every(id => parsedValid.includes(id));
                    if (isSubset) {
                      verifiedTodaySet = parsedValid;
                    }
                  }
                }
              } catch (e) {}

              if (verifiedTodaySet) {
                targetBaseList = verifiedTodaySet;
              } else {
                // 이전 오늘의 10문제 묶음을 추측하거나 다른 모드로 오염시키지 않고 안전한 복원 안내 상태로 전환
                isPracticalSessionUnrecoverable = true;
                targetBaseList = [];
                targetActiveList = [];
              }
            } else {
              // round, frequent, pdf_core, calc, cpm, all 등 정적 필터 모드는 필터 재계산으로 온전히 복구
              const oldMode = currentMode;
              const oldFilter = currentFilterType;
              const oldFreq = currentFreqThreshold;
              const oldRound = currentRoundFilter;
              const oldQuery = currentSearchQuery;

              currentMode = targetMode;
              currentFilterType = targetFilterType;
              currentFreqThreshold = targetFreqThreshold;
              currentRoundFilter = targetRoundFilter;
              currentSearchQuery = '';

              targetBaseList = computeActiveQuestionList();

              currentMode = oldMode;
              currentFilterType = oldFilter;
              currentFreqThreshold = oldFreq;
              currentRoundFilter = oldRound;
              currentSearchQuery = oldQuery;
            }
          }

          if (isPracticalSessionUnrecoverable) {
            currentMode = 'today10';
            currentFilterType = 'all';
            currentFreqThreshold = 1;
            currentRoundFilter = 'all';
            currentSearchQuery = targetSearchQuery;
            modeBaseQuestionList = [];
            activeQuestionList = [];
            currentActiveIndex = 0;

            const searchInput = document.getElementById('prac-search-input');
            if (searchInput) searchInput.value = currentSearchQuery;

            updateFilterUIControls();
            renderPracticalMatrix();
            renderCurrentPracticalQuestion();
            updatePracticalStatsUI();
            if (!isSilent) {
              scrollToWorkspace();
            }
            return true;
          }

          targetActiveList = sess.activeList.filter(id => QUESTION_MAP[id]);

          // [v14.1 FIX] activeList가 비어있더라도 임의로 전체 DB(347문항)로 덮어쓰지 않고 빈 상태 안내를 온전히 유지

          // 상태 원자적 적용 (이전 메모리 상태 완전 격리 후 대입)
          currentMode = targetMode;
          currentRoundFilter = targetRoundFilter;
          currentFilterType = targetFilterType;
          currentFreqThreshold = targetFreqThreshold;
          currentSearchQuery = targetSearchQuery;
          modeBaseQuestionList = targetBaseList;
          activeQuestionList = targetActiveList;
          if (targetMode === 'custom') {
            currentCustomLabel = sess.customLabel || '맞춤 문제';
            currentCustomIds = (Array.isArray(sess.customIds) ? sess.customIds : targetBaseList).filter(id => QUESTION_MAP[id]);
          }

          currentActiveIndex = (sess.activeIndex >= 0 && sess.activeIndex < activeQuestionList.length) ? sess.activeIndex : 0;

          const searchInput = document.getElementById('prac-search-input');
          if (searchInput) searchInput.value = currentSearchQuery;

          updateFilterUIControls();
          renderPracticalMatrix();
          renderCurrentPracticalQuestion();
          updatePracticalStatsUI();
          if (!isSilent) {
            showResumeToast('이전 학습 세션(' + (currentActiveIndex + 1) + '번 문항)으로 이어졌습니다.');
            scrollToWorkspace();
          }
          return true;
        }
      }
    } catch (e) {}
    if (!isSilent) {
      window.startPracticalMode('resume');
    }
    return false;
  }

  function showResumeToast(msg) {
    const el = document.getElementById('prac-resume-notice');
    if (!el) return;
    el.textContent = msg;
    el.hidden = false;
    setTimeout(() => { el.hidden = true; }, 4000);
  }

  // [v13.2] 문항 데이터 파일을 받지 못했을 때(끊긴 회선 등): 오류로 멈추지 않고 안내 + 다시 불러오기
  if (!Array.isArray(window.PRACTICAL_EXAM_DB)) { window.PRACTICAL_EXAM_DB = []; window.CN_DATA_MISSING = true; }
  if (!window.PRACTICAL_EXAM_VARIANTS || typeof window.PRACTICAL_EXAM_VARIANTS !== 'object') window.PRACTICAL_EXAM_VARIANTS = {};
  if (!window.PRACTICAL_EXAM_ID_ALIASES || typeof window.PRACTICAL_EXAM_ID_ALIASES !== 'object') window.PRACTICAL_EXAM_ID_ALIASES = {};
  if (!Array.isArray(window.PRACTICAL_EXAM_ROUNDS)) window.PRACTICAL_EXAM_ROUNDS = [];
  if (window.CN_DATA_MISSING) {
    document.addEventListener('DOMContentLoaded', function () {
      const sec = document.getElementById('practical-exam-section');
      if (!sec || document.getElementById('cn-data-missing')) return;
      const box = document.createElement('div');
      box.id = 'cn-data-missing'; box.className = 'cn-data-missing'; box.setAttribute('role', 'alert');
      box.innerHTML = '<b>문항 데이터를 불러오지 못했어요.</b><span>인터넷 연결이 끊겼거나 느린 것 같아요. 연결을 확인한 뒤 다시 불러와 주세요.</span><button type="button" onclick="location.reload()">다시 불러오기</button>';
      sec.insertBefore(box, sec.firstChild);
    });
  }

  // Question Lookup Map
  const QUESTION_MAP = window.QUESTION_MAP = {};
  window.PRACTICAL_EXAM_DB.forEach((q, idx) => {
    q._index = idx;
    QUESTION_MAP[q.id] = q;
  });

  // 중복 문항 병합에 따른 기존 학습 기록 이전 (1회 실행, 기록 손실 방지)
  (function migrateMergedQuestionIds() {
    const A = window.PRACTICAL_EXAM_ID_ALIASES || {};
    if (!Object.keys(A).length) return;
    const to = (id) => (A[id] && QUESTION_MAP[A[id]]) ? A[id] : id;
    const readJ = (k, fb) => { try { const r = safeStorage.getItem(k); return r ? JSON.parse(r) : fb; } catch (e) { return fb; } };
    const writeJ = (k, v) => { try { safeStorage.setItem(k, JSON.stringify(v)); } catch (e) {} };
    const mapArr = (arr) => Array.isArray(arr) ? Array.from(new Set(arr.map(to))) : arr;
    ['civil_nav_prac_wrongs', 'civil_nav_prac_review_tags', 'civil_nav_prac_today_set'].forEach(k => {
      const v = readJ(k, null); if (Array.isArray(v)) writeJ(k, mapArr(v));
    });
    ['civil_nav_prac_progress', 'civil_nav_prac_drafts'].forEach(k => {
      const o = readJ(k, null); if (!o || typeof o !== 'object') return;
      let changed = false;
      Object.keys(o).forEach(id => { if (A[id]) { const t = to(id); if (!o[t]) o[t] = o[id]; delete o[id]; changed = true; } });
      if (changed) writeJ(k, o);
    });
    const sess = readJ('civil_nav_prac_last_session', null);
    if (sess && typeof sess === 'object') {
      ['activeList', 'modeBaseList'].forEach(f => { if (Array.isArray(sess[f])) sess[f] = mapArr(sess[f]); });
      if (sess.lastId) sess.lastId = to(sess.lastId);
      writeJ('civil_nav_prac_last_session', sess);
    }
    try { const l = safeStorage.getItem('civil_nav_prac_last_id'); if (l && A[l]) safeStorage.setItem('civil_nav_prac_last_id', to(l)); } catch (e) {}
  })();

  // Font Size Management (A- / A / A+)
  function setPracFontSize(scale) {
    if (!['sm', 'base', 'lg'].includes(scale)) scale = 'base';
    fontScale = scale;
    const rootEl = document.getElementById('practical-exam-section');
    if (rootEl) {
      rootEl.setAttribute('data-prac-scale', scale);
    }
    ['sm', 'base', 'lg'].forEach(s => {
      const btn = document.getElementById('prac-font-btn-' + s);
      if (btn) {
        btn.setAttribute('aria-pressed', s === scale ? 'true' : 'false');
      }
    });
    try {
      safeStorage.setItem('civil_nav_prac_font_scale', scale);
    } catch (e) {}
  }

  function restorePracFontSize() {
    try {
      const saved = safeStorage.getItem('civil_nav_prac_font_scale') || 'base';
      setPracFontSize(saved);
    } catch (e) {
      setPracFontSize('base');
    }
  }

  // Collapsible Panels Management
  function togglePracticalMatrixPanel(forceState) {
    const panel = document.getElementById('prac-matrix-panel');
    const label = document.getElementById('prac-top-matrix-text');
    const btn = document.getElementById('prac-top-btn-matrix');
    if (!panel) return;

    if (typeof forceState === 'boolean') {
      isMatrixOpen = forceState;
    } else {
      isMatrixOpen = !isMatrixOpen;
    }

    if (isMatrixOpen) {
      panel.classList.remove('collapsed');
      if (label) label.textContent = '문항 번호판 접기 ▲';
      if (btn) {
        btn.classList.add('is-active');
        btn.setAttribute('aria-expanded', 'true');
      }
    } else {
      panel.classList.add('collapsed');
      if (label) label.textContent = '문항 번호판 (' + activeQuestionList.length + ') ▼';
      if (btn) {
        btn.classList.remove('is-active');
        btn.setAttribute('aria-expanded', 'false');
      }
    }
  }

  function togglePracticalFilterPanel(forceState) {
  const panel = document.getElementById('prac-filter-panel');
  const label = document.getElementById('prac-top-filters-text');
  const btn = document.getElementById('prac-top-btn-filters');
  if (!panel) return;

  if (typeof forceState === 'boolean') {
    isFilterOpen = forceState;
  } else {
    isFilterOpen = !isFilterOpen;
  }

  if (isFilterOpen) {
    panel.classList.remove('collapsed');
    if (label) label.textContent = '학습 범위 ▲';
    if (btn) {
      btn.classList.add('is-active');
      btn.setAttribute('aria-expanded', 'true');
    }
  } else {
    panel.classList.add('collapsed');
    if (label) label.textContent = '학습 범위 ▼';
    if (btn) {
      btn.classList.remove('is-active');
      btn.setAttribute('aria-expanded', 'false');
    }
  }
}

  function openRoundSelectorDialog() {
    togglePracticalFilterPanel(true);
    const roundSelect = document.getElementById('prac-round-select');
    if (roundSelect) {
      roundSelect.focus();
      roundSelect.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
  }

  // NLP & Matching Engine with Precise Particle Handling & Antonym/Negation Protection
  const GENERIC_SUFFIXES = new Set([
    '공법', '지반', '현상', '방법', '효과', '시험', '작업', '구조', '재료', '설계', '시공',
    '장치', '측정', '기준', '시설', '형식', '종류', '방식', '상태', '파괴', '균열', '변형'
  ]);

  function isGenericOnly(s) {
    return GENERIC_SUFFIXES.has(s);
  }

  function stripTrailingParticles(word) {
    if (!word || word.length <= 1) return word;
    const cleaned = word.replace(/[^가-힣a-z0-9]/g, '');
    // Verb endings: 한다, 하다, 된다, 되다, 이다
    if (cleaned.length >= 4 && /(?:한다|하다|된다|되다|이다)$/.test(cleaned)) {
      return cleaned.replace(/(?:한다|하다|된다|되다|이다)$/, '');
    }
    // Multi-char particles: 에서, 으로, 에게, 부터, 까지, 보다, 로서, 로써
    if (cleaned.length >= 4 && /(?:에서|으로|에게|부터|까지|보다|로서|로써)$/.test(cleaned)) {
      return cleaned.replace(/(?:에서|으로|에게|부터|까지|보다|로서|로써)$/, '');
    }
    // Single-char particles: 은, 는, 이, 가, 을, 를, 의, 에
    // (Note: Do NOT strip '도', '만', '로' because they are root morphemes in 강도, 밀도, 항만, 도로, 관로)
    if (cleaned.length >= 3 && /(?:은|는|이|가|을|를|의|에)$/.test(cleaned)) {
      return cleaned.replace(/(?:은|는|이|가|을|를|의|에)$/, '');
    }
    return cleaned;
  }

  function normalizeText(s) {
    return String(s || '')
      .toLowerCase()
      .replace(/^\d+\.\s*/, '')
      .replace(/\([^)]*\)|\[[^\]]*\]/g, ' ')
      .replace(/\b(및|와|과|또는|혹은)\b/g, ' ')
      .split(/[\s,./:;'"“”‘’\-_/\\\r\n]+/)
      .map(w => stripTrailingParticles(w.trim()))
      .filter(Boolean)
      .join('');
  }

  function tokenizeText(s) {
    return String(s || '')
      .toLowerCase()
      .replace(/\([^)]*\)|\[[^\]]*\]/g, ' ')
      .split(/[\s,./:;'"“”‘’\-_/\\\r\n]+/)
      .map(w => stripTrailingParticles(w.trim()))
      .filter((x) => x.length > 1 && !['의', '을', '를', '은', '는', '이', '가', '과', '와', '및', '에', '에서', '으로', '로', '도', '만', '것'].includes(x));
  }

  const ANTONYM_PAIRS = [
    ['증가', '감소'], ['증가', '저하'], ['증대', '감소'], ['증대', '저하'],
    ['향상', '저하'], ['인장', '압축'], ['상류', '하류'], ['건식', '습식'],
    ['표층', '심층'], ['주동', '수동'], ['전반', '국부'], ['정적', '동적'], ['초기', '후기'], ['선단', '주면'],
    ['정수위', '변수위'], ['상로', '하로'], ['단실', '다실'], ['직립', '경사'], ['개수성', '차수성'],
    ['공기케이슨', '오픈케이슨'], ['정규압밀', '과압밀'], ['액성', '소성'], ['주동토압', '정지토압'], ['수동토압', '정지토압']
  ];

  function hasAntonymConflict(v, u) {
    const vn = normalizeText(v);
    const un = normalizeText(u);
    for (const [w1, w2] of ANTONYM_PAIRS) {
      if ((vn.includes(w1) && un.includes(w2)) || (vn.includes(w2) && un.includes(w1))) {
        return true;
      }
    }
    return false;
  }

  // Refined Negation Conflict: Checks if user negated a positive term, or vice-versa
  function hasNegationConflict(v, u) {
    const vn = String(v || '').toLowerCase();
    const un = String(u || '').toLowerCase();
    const negWords = ['아니다', '아님', '않다', '없다', '제외'];
    const vHasNeg = negWords.some(w => vn.includes(w));
    const uHasNeg = negWords.some(w => un.includes(w));
    if (!vHasNeg && uHasNeg) return true;
    if (vHasNeg && !uHasNeg) return true;
    return false;
  }

  function diceSimilarity(a, b) {
    if (!a || !b) return 0;
    if (a === b) return 1;
    if (a.includes(b) || b.includes(a)) {
      const minLen = Math.min(a.length, b.length);
      const maxLen = Math.max(a.length, b.length);
      return minLen / maxLen;
    }
    const A = new Set([...a].slice(0, -1).map((_, i) => a.slice(i, i + 2)));
    const B = new Set([...b].slice(0, -1).map((_, i) => b.slice(i, i + 2)));
    const U = new Set([...A, ...B]);
    return U.size ? [...A].filter((x) => B.has(x)).length / U.size : 0;
  }

  // 표기 변형·동의어 묶음 (한 묶음 안의 표현은 서로 같은 답으로 인정)
  const SYNONYM_GROUPS = [
    ['소일네일링', '쏘일네일링', 'soil nailing'], ['훠폴링', '포어폴링', 'fore poling', 'forepoling'],
    ['클램셸', '크램셸', '크램셀', '클램쉘', 'clamshell'], ['웰포인트', 'well point', '웰 포인트'],
    ['샌드드레인', 'sand drain', '샌드 드레인'], ['페이퍼드레인', 'paper drain', '페이퍼 드레인'],
    ['프리로딩', 'preloading', '선행재하'], ['숏크리트', 'shotcrete', '뿜어붙이기 콘크리트'], ['록볼트', '락볼트', 'rock bolt'],
    ['라인드릴링', 'line drilling'], ['쿠션블라스팅', 'cushion blasting'], ['스무스블라스팅', 'smooth blasting'],
    ['프리스플리팅', 'pre-splitting', 'presplitting', '프리 스플리팅'], ['베노토', 'benoto'], ['어스드릴', 'earth drill'],
    ['리버스서큘레이션', 'RCD', '역순환'], ['슬립폼', 'slip form'], ['슬라이딩폼', 'sliding form'],
    ['캔틸레버', 'FCM', '외팔보'], ['이동식 지보', 'MSS'], ['연속압출', '압출공법', 'ILM'], ['프리캐스트 세그먼트', 'PSM'],
    ['지오텍스타일', 'geotextile'], ['지오그리드', 'geogrid'], ['지오멤브레인', 'geomembrane'], ['지오콤포지트', 'geocomposite'],
    ['평판재하시험', 'PBT', 'PLT'], ['표준관입시험', 'SPT'], ['콘관입시험', 'CPT', '원추관입시험'], ['공내재하시험', '프레셔미터', 'PMT'],
    ['딜라토미터', 'DMT'], ['베인시험', 'vane'], ['액성한계', 'LL'], ['소성한계', 'PL'], ['수축한계', 'SL'],
    ['정재하시험', '정적재하시험'], ['동재하시험', '동적재하시험'], ['모래다짐말뚝', 'SCP', '샌드컴팩션파일'],
    ['연속철근콘크리트포장', 'CRCP'], ['무근콘크리트포장', 'JCP'], ['철근콘크리트포장', 'JRCP'],
    ['압밀그라우팅', '콘솔리데이션그라우팅', 'consolidation grouting'], ['커튼그라우팅', 'curtain grouting'],
    ['블로업', 'blow up', '블로우업'], ['펌핑', 'pumping'], ['스폴링', 'spalling'], ['펀치아웃', 'punch out', '펀칭아웃'],
    ['프론트잭킹', '프론트젝킹', 'front jacking'], ['보강토', 'reinforced earth'], ['어스앵커', 'earth anchor', '그라운드앵커']
  ];
  const _synNorm = (x) => String(x || '').toLowerCase().replace(/[\s\-_]/g, '');
  function expandSynonyms(list) {
    const out = list.slice();
    list.forEach(v => {
      const vn = _synNorm(v);
      SYNONYM_GROUPS.forEach(g => {
        g.forEach(m => {
          const mn = _synNorm(m);
          if (mn.length >= 2 && vn.includes(mn)) {
            g.forEach(o => { if (o !== m) out.push(vn.replace(mn, _synNorm(o))); });
          }
        });
      });
    });
    return [...new Set(out.filter(Boolean))];
  }

  function getVariants(item) {
    const out = [item, item.replace(/\([^)]*\)/g, '')];
    (item.match(/\(([^)]*)\)/g) || []).forEach((x) => out.push(x.slice(1, -1)));
    const base = [...new Set(out.flatMap((x) => x.split('/')).map((x) => x.trim()).filter(Boolean))];
    return expandSynonyms(base);
  }

  // 괄호 안의 쉼표·슬래시는 나누지 않는 분리기
  function splitOutsideParens(text, seps) {
    const parts = []; let depth = 0, cur = '';
    for (const ch of String(text)) {
      if (ch === '(' || ch === '[') depth++;
      if (ch === ')' || ch === ']') depth = Math.max(0, depth - 1);
      if (depth === 0 && seps.includes(ch)) { parts.push(cur); cur = ''; } else { cur += ch; }
    }
    parts.push(cur);
    return parts.map(x => x.trim()).filter(Boolean);
  }

  function parseAnswerItems(text) {
    const raw = String(text || '').trim();
    if (!raw) return [];
    const lines = raw.split(/\r?\n/).map((x) => x.trim()).filter(Boolean);
    if (lines.length > 1) {
      const stripped = lines.map(x => x.replace(/^\s*(?:\d+[\.\)]|\([0-9a-zA-Z가-힣]+\)|[①-⑳•\-])\s*/, '').trim()).filter(Boolean);
      if (stripped.length) return [...new Set(stripped)];
    }
    return splitOutsideParens(raw, [',', '/']).map(x => x.replace(/^\s*(?:\d+[\.\)]|\([0-9a-zA-Z가-힣]+\)|[①-⑳•\-])\s*/, '').trim()).filter(Boolean);
  }

  function parseUserItems(text) {
    const raw = String(text || '').trim();
    if (!raw) return [];
    const lines = raw.split(/\r?\n/).map(l => l.trim()).filter(Boolean);
    if (lines.length > 1) {
      return lines.map(l => l.replace(/^\s*(?:\d+[\.\)]|\([0-9a-zA-Z가-힣]+\)|[①-⑳•\-])\s*/, '').trim()).filter(Boolean);
    }
    return raw.split(/[,/]+/).map(x => x.replace(/^\s*(?:\d+[\.\)]|\([0-9a-zA-Z가-힣]+\)|[①-⑳•\-])\s*/, '').trim()).filter(Boolean);
  }

  function extractRequiredCount(question) {
    return Number(String(question || '').match(/(\d+)\s*(?:가지만|가지|개|종류|가지를)/)?.[1]) || null;
  }

  function extractUnit(text) {
    if (!text) return null;
    const t = String(text).toLowerCase();
    const units = [
      '개월', '시간', 'kgf/cm2', 'kgf/cm²', 'n/mm2', 'n/mm²', 'ton/m2', 't/m2',
      'mpa', 'kpa', 'gpa', 'pa',
      'km/h', 'm/s',
      'm3', 'm²', 'm3', 'm²', 'cm3', 'cm²', '리터',
      '년', '주', '일', '시', '분', '초',
      'km', 'cm', 'mm', 'm',
      'ton', 'tf', 'kgf', 'kn', 'kg', 'g', 't',
      '%'
    ];
    for (const u of units) {
      const escaped = (u === '%') ? '%' : (u.indexOf('/') !== -1 ? u.split('/').join('\\/') : u);
      const reg = new RegExp('(\\d+(?:\\.\\d+)?)\\s*' + escaped + '(?:\\b|[가-힣\\s]|$)', 'i');
      if (reg.test(t)) {
        return u;
      }
    }
    return null;
  }

  const unitFamilies = [
    { name: 'time', units: ['년', '개월', '주', '일', '시간', '시', '분', '초'] },
    { name: 'pressure', units: ['mpa', 'kpa', 'gpa', 'pa', 'n/mm2', 'n/mm²', 'kgf/cm2', 'kgf/cm²', 't/m2', 'ton/m2'] },
    { name: 'length', units: ['km', 'm', 'cm', 'mm'] },
    { name: 'mass', units: ['kn', 'n', 'kgf', 'tf', 'ton', 't', 'kg', 'g'] }
  ];

  function getUnitFamily(unit) {
    if (!unit) return null;
    const u = unit.toLowerCase();
    for (const f of unitFamilies) {
      if (f.units.includes(u)) return f;
    }
    return null;
  }

  function hasConflictingUnit(target, input) {
    const tu = extractUnit(target);
    const iu = extractUnit(input);
    if (!tu || !iu) return false;
    if (tu === iu) return false;

    const tf = getUnitFamily(tu);
    const inf = getUnitFamily(iu);

    if (tf && inf) {
      return tu !== iu;
    }
    return tu !== iu;
  }

  function matchValue(target, input) {
    if (hasNegationConflict(target, input)) return false;
    if (hasAntonymConflict(target, input)) return false;
    if (hasConflictingUnit(target, input)) return false;

    const an = normalizeText(target);
    const un = normalizeText(input);
    if (!an || !un) return false;
    if (an === un) return true;

    // Numbers check: if both contain digits, digits must match exactly
    const numTarget = (target.match(/\d+(?:\.\d+)?/g) || []).join(',');
    const numInput = (input.match(/\d+(?:\.\d+)?/g) || []).join(',');
    if (numTarget && numInput && numTarget !== numInput) {
      return false;
    }

    if (un.includes(an)) return true;
    if (an.includes(un)) {
      if (un.length >= 2 && (un.length / an.length) >= 0.5) return true;
    }
    return diceSimilarity(an, un) >= 0.72;
  }

  function matchItem(v, u) {
    return matchValue(v, u);
  }

  function parseRawUserItems(text) {
    const raw = String(text || '').trim();
    if (!raw) return [];
    const lines = raw.split(/\r?\n/).map(l => l.trim()).filter(Boolean);
    if (lines.length > 1) {
      return lines;
    }
    return raw.split(/[,]+/).map(x => x.trim()).filter(Boolean);
  }

  function getSlotBinding(item, slots) {
    let matchedPrefixSlotIdx = -1;
    let matchedSubjectSlotIdx = -1;

    slots.forEach((slot, sIdx) => {
      const hasPrefix = slot.prefixes && slot.prefixes.some(p => new RegExp(`(?:^|\\s)${p}(?:\\.|\\)|\\s|:)`, 'i').test(item));
      if (hasPrefix) matchedPrefixSlotIdx = sIdx;

      const hasSubject = slot.subjects && slot.subjects.some(sub => item.includes(sub));
      if (hasSubject) matchedSubjectSlotIdx = sIdx;
    });

    return {
      prefixIdx: matchedPrefixSlotIdx,
      subjectIdx: matchedSubjectSlotIdx
    };
  }

  function gradeDescAnswer(q, userText) {
    if (q.gradingType === 'self') {
      return { isCorrect: false, selfPending: true, matched: [], missed: [], count: 0, target: 0 };
    }
    // 1. SEQUENCE GRADING
    if (q.gradingType === 'sequence') {
      const targetSeq = q.targetSequence || (q.modelAnswer.match(/\b\d+\b/g) || []);
      const userDigits = (String(userText || '').match(/\b\d+\b/g) || []);
      const isExactMatch = (targetSeq.length > 0 && targetSeq.length === userDigits.length && targetSeq.every((d, i) => d === userDigits[i]));
      return {
        isCorrect: isExactMatch,
        count: isExactMatch ? targetSeq.length : 0,
        target: targetSeq.length,
        matched: isExactMatch ? [userDigits.join(' -> ')] : [],
        missed: isExactMatch ? [] : [targetSeq.join(' -> ')]
      };
    }

    // 2. PAIRED / SLOTTED GRADING (Explicit Binding First, Strict No Leaks)
    if (q.gradingType === 'paired' && q.slots && q.slots.length > 0) {
      const slots = q.slots;
      const rawItems = parseRawUserItems(userText);
      const slotMatches = new Array(slots.length).fill(false);
      const matched = [];
      const missed = [];
      const usedUserIndices = new Set();
      const inputConflictWarnings = [];

      // Pass 1: Explicitly bound items (has prefix or subject)
      rawItems.forEach((item, itemIdx) => {
        const { prefixIdx, subjectIdx } = getSlotBinding(item, slots);

        if (prefixIdx >= 0 && subjectIdx >= 0 && prefixIdx !== subjectIdx) {
          inputConflictWarnings.push(`"${item}": 번호와 대상 명칭이 서로 일치하지 않습니다.`);
          usedUserIndices.add(itemIdx);
          return;
        }

        const boundSlotIdx = (prefixIdx >= 0) ? prefixIdx : subjectIdx;
        if (boundSlotIdx >= 0) {
          usedUserIndices.add(itemIdx);
          const slot = slots[boundSlotIdx];

          let val = item;
          if (slot.prefixes) {
            slot.prefixes.forEach(p => {
              val = val.replace(new RegExp(`^\\s*${p}[\\.\\)\\:\\s]+`, 'i'), '').trim();
            });
          }
          if (slot.subjects) {
            slot.subjects.forEach(sub => {
              val = val.replace(new RegExp(`^\\s*${sub}[\\s\\:\\-]+`, 'i'), '').trim();
            });
          }

          if (hasConflictingUnit(slot.target, val)) {
            return;
          }

          if (matchValue(slot.target, val) || (slot.variants && slot.variants.some(v => matchValue(v, val)))) {
            slotMatches[boundSlotIdx] = true;
            matched.push(`${slot.label || boundSlotIdx + 1}: ${slot.target}`);
          }
        }
      });

      // Pass 2: Unbound items (strictly NO prefix and NO subject) assigned positionally to unassigned slots
      let unboundItemIdx = 0;
      slots.forEach((slot, sIdx) => {
        if (slotMatches[sIdx]) return;

        while (unboundItemIdx < rawItems.length) {
          if (!usedUserIndices.has(unboundItemIdx)) {
            const { prefixIdx, subjectIdx } = getSlotBinding(rawItems[unboundItemIdx], slots);
            if (prefixIdx === -1 && subjectIdx === -1) {
              break;
            }
          }
          unboundItemIdx++;
        }

        if (unboundItemIdx < rawItems.length) {
          const item = rawItems[unboundItemIdx];
          usedUserIndices.add(unboundItemIdx);
          unboundItemIdx++;

          const cleaned = item.replace(/^\s*(?:\d+[\.\)]|\([0-9a-zA-Z가-힣]+\)|[①-⑳•\-])\s*/, '').trim();

          if (hasConflictingUnit(slot.target, cleaned)) {
            missed.push(`${slot.label || sIdx + 1}: ${slot.target}`);
            return;
          }

          if (matchValue(slot.target, cleaned) || (slot.variants && slot.variants.some(v => matchValue(v, cleaned)))) {
            slotMatches[sIdx] = true;
            matched.push(`${slot.label || sIdx + 1}: ${slot.target}`);
          } else {
            missed.push(`${slot.label || sIdx + 1}: ${slot.target}`);
          }
        } else {
          missed.push(`${slot.label || sIdx + 1}: ${slot.target}`);
        }
      });

      const matchedCount = slotMatches.filter(Boolean).length;
      const isCorrect = (matchedCount === slots.length);
      return {
        isCorrect,
        count: matchedCount,
        target: slots.length,
        matched,
        missed,
        warnings: inputConflictWarnings
      };
    }

    // 3. UNORDERED LIST / EXPLANATION GRADING
    const answers = (q.gradingType === 'desc') ? [String(q.modelAnswer || q.answer || '').trim()] : parseAnswerItems(q.modelAnswer || q.answer);
    let rawUserItems = parseUserItems(userText);
    // 한 줄에 띄어쓰기로만 나열한 답(예: "직립제 경사제 혼성제")도 항목으로 나누어 대조
    if (!q._noSpaceSplit && answers.length >= 2 && rawUserItems.length === 1 && /\s/.test(rawUserItems[0])) {
      const spaced = rawUserItems[0].split(/\s+/).filter(Boolean);
      if (spaced.length >= 2) {
        const qq = Object.assign({}, q, { _noSpaceSplit: true });
        const whole = gradeDescAnswer(qq, rawUserItems[0]);
        const split = gradeDescAnswer(qq, spaced.join('\n'));
        return (split.count > whole.count) ? split : whole;
      }
    }

    // Deduplicate identical user tokens to prevent repeating the same answer
    const seenNorms = new Set();
    const uniqueUserItems = [];
    rawUserItems.forEach(u => {
      const norm = normalizeText(u);
      if (!norm) return;
      if (!seenNorms.has(norm)) {
        seenNorms.add(norm);
        uniqueUserItems.push(u);
      }
    });

    const matchedIndices = new Set();
    const matched = [];
    const missed = [];
    const usedUserIndices = new Set();

    answers.forEach((ans, ansIdx) => {
      const extra = (q.acceptAlso && q.acceptAlso[String(ansIdx)]) ? q.acceptAlso[String(ansIdx)] : [];
      const vars = getVariants(ans).concat(expandSynonyms(extra));
      let found = false;
      for (let i = 0; i < uniqueUserItems.length; i++) {
        if (usedUserIndices.has(i)) continue;
        const u = uniqueUserItems[i];
        if (vars.some(v => matchValue(v, u))) {
          usedUserIndices.add(i);
          matchedIndices.add(ansIdx);
          matched.push(ans);
          found = true;
          break;
        }
      }
      if (!found) {
        missed.push(ans);
      }
    });

    const needed = q.minCriteriaRequired || extractRequiredCount(q.question);
    const target = needed || answers.length;
    const isCorrect = answers.length >= 2 ? (matchedIndices.size >= target) : (matchedIndices.size > 0);

    return {
      isCorrect,
      matched,
      missed,
      count: matchedIndices.size,
      target
    };
  }
  // Filtering Logic
  function computeActiveQuestionList() {
    const allDb = window.PRACTICAL_EXAM_DB;
    let list;

    if (currentMode === 'wrongs') {
      const wrongs = (typeof getPracWrongs === 'function') ? getPracWrongs() : [];
      list = wrongs.map(id => QUESTION_MAP[id]).filter(Boolean);
    } else if (currentMode === 'review') {
      const tags = (typeof getPracReviewTags === 'function') ? getPracReviewTags() : [];
      list = tags.map(id => QUESTION_MAP[id]).filter(Boolean);
    } else if (currentMode === 'custom') {
      list = currentCustomIds.map(id => QUESTION_MAP[id]).filter(Boolean);
    } else if (currentMode === 'today10') {
      try {
        const savedRaw = safeStorage.getItem('civil_nav_prac_today_set');
        if (savedRaw) {
          const parsed = JSON.parse(savedRaw);
          if (Array.isArray(parsed) && parsed.length > 0) {
            list = parsed.map(id => QUESTION_MAP[id]).filter(Boolean);
          }
        }
      } catch(e) {}
      if (!list) list = [];
    } else {
      list = [...allDb];
    }

    if (currentMode === 'pdf_core') {
      list = list.filter(q => q.isPdfCore === true);
    }

    if (currentFilterType !== 'all') {
      list = list.filter(q => q.type === currentFilterType);
    }

    if (currentFreqThreshold > 1) {
      list = list.filter(q => (q.frequency || 1) >= currentFreqThreshold);
      list.sort((a, b) => (b.frequency || 1) - (a.frequency || 1));
    }

    if (currentRoundFilter !== 'all') {
      list = list.filter(q => q.rounds && q.rounds.includes(currentRoundFilter));
    }

    if (currentSearchQuery && currentSearchQuery.trim()) {
      const qLower = currentSearchQuery.trim().toLowerCase();
      list = list.filter(q => {
        return (q.title && q.title.toLowerCase().includes(qLower)) ||
               (q.question && q.question.toLowerCase().includes(qLower)) ||
               (q.subject && q.subject.toLowerCase().includes(qLower)) ||
               (q.id && q.id.toLowerCase().includes(qLower)) ||
               (q.cheatSheetSummary && q.cheatSheetSummary.toLowerCase().includes(qLower)) ||
               (q.rounds && q.rounds.some(r => r.includes(qLower)));
      });
    }

    return list.map(q => q.id);
  }

  // Start Mode with "오늘의 10문제" Date Persistence (기기 현지 자정 기준)
  function startPracticalMode(mode, options) {
    isPracticalSessionUnrecoverable = false;
    sessionReviewAttempted = {};

    // [v14.1 FIX] 새 모드/유형 전환 시 검색어와 화면 검색창을 먼저 원자적으로 초기화
    // (이전 모드의 검색어가 잔류하여 목록 계산이 0개가 되거나 전체 347문항으로 덮어써지는 오류 방지)
    currentSearchQuery = '';
    const searchInput = document.getElementById('prac-search-input');
    if (searchInput) searchInput.value = '';
    const allDb = window.PRACTICAL_EXAM_DB;
    const progress = getPracProgress();
    const wrongs = getPracWrongs();
    const forceNewSet = (options && options.forceNewSet === true);

    if (mode === 'round') {
      const rnd = (options && options.round) ? options.round : '';
      if (!isValidPracticalRound(rnd) || rnd === 'all') {
        alert('유효하지 않은 출제 회차입니다. 전체 문제로 전환합니다.');
        currentMode = 'all';
        currentRoundFilter = 'all';
        currentFilterType = 'all';
        currentFreqThreshold = 1;
        currentSearchQuery = '';
        activeQuestionList = computeActiveQuestionList();
        currentActiveIndex = 0;
      } else {
        currentMode = 'round';
        currentRoundFilter = rnd;
        currentFilterType = 'all';
        currentFreqThreshold = 1;
        currentSearchQuery = '';
        activeQuestionList = computeActiveQuestionList();
        currentActiveIndex = 0;
      }
    } else if (mode === 'today10') {
      currentMode = 'today10';
      currentFilterType = 'all';
      currentFreqThreshold = 1;
      currentRoundFilter = 'all';
      currentSearchQuery = '';

      const todayStr = getLocalTodayYMD();
      let todaySet = null;

      try {
        const savedDate = safeStorage.getItem('civil_nav_prac_today_date');
        const savedRaw = safeStorage.getItem('civil_nav_prac_today_set');
        if (!forceNewSet && savedDate === todayStr && savedRaw) {
          todaySet = JSON.parse(savedRaw);
        }
      } catch (e) {}

      if (!todaySet || !Array.isArray(todaySet) || todaySet.length === 0) {
        // [v11.0 SMART REVIEW QUEUE] 50% recent wrongs + 30% confused/tagged + 20% fresh unattempted
        const reviewTags = getPracReviewTags();
        const wrongQs = wrongs.map(id => QUESTION_MAP[id]).filter(Boolean).sort(() => 0.5 - Math.random());
        const taggedQs = reviewTags.map(id => QUESTION_MAP[id]).filter(q => q && !wrongs.includes(q.id)).sort(() => 0.5 - Math.random());

        const pickedWrongs = wrongQs.slice(0, 5);
        const pickedTags = taggedQs.slice(0, 3);
        const existingPickedIds = new Set([...pickedWrongs.map(q => q.id), ...pickedTags.map(q => q.id)]);

        const remainingCount = 10 - existingPickedIds.size;
        const freshCandidates = allDb.filter(q => !existingPickedIds.has(q.id)).sort((a, b) => {
          const aSolved = (progress[a.id] && progress[a.id].solved) ? 1 : 0;
          const bSolved = (progress[b.id] && progress[b.id].solved) ? 1 : 0;
          if (aSolved !== bSolved) return aSolved - bSolved;
          return (b.frequency || 1) - (a.frequency || 1);
        });
        const pickedFresh = freshCandidates.slice(0, remainingCount);

        todaySet = [...pickedWrongs, ...pickedTags, ...pickedFresh].sort(() => 0.5 - Math.random()).map(q => q.id);
        try {
          safeStorage.setItem('civil_nav_prac_today_date', todayStr);
          safeStorage.setItem('civil_nav_prac_today_set', JSON.stringify(todaySet));
        } catch (e) {}
      }

      activeQuestionList = todaySet;
      currentActiveIndex = 0;
    } else if (mode === 'frequent') {
      currentMode = 'frequent';
      const th = (options && options.threshold) ? options.threshold : 2;
      currentFreqThreshold = th;
      currentFilterType = 'desc';
      currentRoundFilter = 'all';
      currentSearchQuery = '';
      activeQuestionList = computeActiveQuestionList();
      currentActiveIndex = 0;
    } else if (mode === 'pdf_core') {
      currentMode = 'pdf_core';
      currentFilterType = 'desc';
      currentFreqThreshold = 1;
      currentRoundFilter = 'all';
      currentSearchQuery = '';
      activeQuestionList = computeActiveQuestionList();
      currentActiveIndex = 0;
    } else if (mode === 'wrongs') {
      currentMode = 'wrongs';
      currentFilterType = 'all';
      currentFreqThreshold = 1;
      currentRoundFilter = 'all';
      currentSearchQuery = '';
      activeQuestionList = wrongs.filter(id => QUESTION_MAP[id]);
      currentActiveIndex = 0;
    } else if (mode === 'review') {
      currentMode = 'review';
      const reviewTags = getPracReviewTags();
      currentFilterType = 'all';
      currentFreqThreshold = 1;
      currentRoundFilter = 'all';
      currentSearchQuery = '';
      activeQuestionList = reviewTags.filter(id => QUESTION_MAP[id]);
      currentActiveIndex = 0;
    } else if (mode === 'custom') {
      currentMode = 'custom';
      currentCustomIds = ((options && options.ids) || []).filter(id => QUESTION_MAP[id]);
      currentCustomLabel = (options && options.label) || '맞춤 문제';
      currentFilterType = 'all';
      currentFreqThreshold = 1;
      currentRoundFilter = 'all';
      currentSearchQuery = '';
      activeQuestionList = currentCustomIds.slice();
      currentActiveIndex = Math.max(0, Math.min((options && options.index) || 0, activeQuestionList.length - 1));
    } else if (mode === 'resume') {
      currentMode = 'resume';
      const lastId = getLastQuestionId();
      currentFilterType = 'all';
      currentFreqThreshold = 1;
      currentRoundFilter = 'all';
      currentSearchQuery = '';
      activeQuestionList = allDb.map(q => q.id);
      const foundIdx = activeQuestionList.indexOf(lastId);
      currentActiveIndex = (foundIdx >= 0) ? foundIdx : 0;
    } else if (mode === 'type_desc') {
      currentMode = 'type_desc';
      currentFilterType = 'desc';
      currentFreqThreshold = 1;
      currentRoundFilter = 'all';
      activeQuestionList = computeActiveQuestionList();
      currentActiveIndex = 0;
    } else {
      currentMode = 'all';
      currentFilterType = (options && options.filterType) || 'all';
      currentFreqThreshold = (options && options.freqThreshold) || 1;
      currentRoundFilter = (options && options.round) || 'all';
      activeQuestionList = computeActiveQuestionList();
      currentActiveIndex = 0;
    }

    // [v14.1 FIX] 검색 결과가 0개이거나 목록이 비어있다는 이유로 임의로 전체 DB로 덮어쓰지 않음
    // 빈 목록인 경우 현재 모드와 조건을 유지한 채 빈 상태 안내를 온전히 표시

    // 모드 기본 문제 리스트 보존
    modeBaseQuestionList = activeQuestionList.slice();

    savePracticalSession();
    updateFilterUIControls();
    renderPracticalMatrix();
    renderCurrentPracticalQuestion();
    updatePracticalStatsUI();
  }

  function filterPracticalType(type) {
    currentFilterType = 'all';
    window.startPracticalMode('all', { filterType: 'all' });
  }

  function filterPracticalFrequency(threshold) {
    const th = parseInt(threshold, 10) || 1;
    window.startPracticalMode('frequent', { threshold: th });
  }

  function isValidPracticalRound(roundCode) {
    if (!roundCode) return false;
    if (roundCode === 'all') return true;
    const validRounds = (window.PRACTICAL_EXAM_ROUNDS && window.PRACTICAL_EXAM_ROUNDS.length > 0)
      ? window.PRACTICAL_EXAM_ROUNDS
      : ['24-3', '24-2', '24-1', '23-3', '23-2', '23-1', '22-3', '22-2', '22-1', '21-3', '21-2', '21-1', '20-4', '20-3', '20-2', '20-1'];
    return validRounds.includes(roundCode);
  }
  window.isValidPracticalRound = isValidPracticalRound;

  function filterPracticalRound(roundCode) {
    if (!roundCode || roundCode === 'all') {
      currentRoundFilter = 'all';
      window.startPracticalMode('all');
      return;
    }

    if (!isValidPracticalRound(roundCode)) {
      alert('유효하지 않은 출제 회차입니다. 목록에서 회차를 다시 선택해 주세요.');
      const sel = document.getElementById('prac-filter-round') || document.getElementById('prac-round-select');
      if (sel) sel.value = currentRoundFilter || 'all';
      return;
    }

    window.startPracticalMode('round', { round: roundCode });
  }

  // [v11.0 FIX] 빈 오답/헷갈림 보관함에서 검색 시 347문항 누출 버그 완전 차단
  function handlePracticalSearch(query) {
    if (isPracticalSessionUnrecoverable) {
      currentSearchQuery = (query || '').trim();
      const searchInputEl = document.getElementById('prac-search-input');
      if (searchInputEl && searchInputEl.value !== currentSearchQuery) {
        searchInputEl.value = currentSearchQuery;
      }
      return;
    }
    currentSearchQuery = (query || '').trim();
    const searchInputEl = document.getElementById('prac-search-input');
    if (searchInputEl && searchInputEl.value !== currentSearchQuery) {
      searchInputEl.value = currentSearchQuery;
    }

    // uninitialized(null/undefined)와 정상적인 빈 목록([])을 명확히 구분
    if (modeBaseQuestionList === null || modeBaseQuestionList === undefined) {
      if (currentMode === 'wrongs') {
        modeBaseQuestionList = getPracWrongs().filter(id => QUESTION_MAP[id]);
      } else if (currentMode === 'review') {
        modeBaseQuestionList = getPracReviewTags().filter(id => QUESTION_MAP[id]);
      } else {
        modeBaseQuestionList = (activeQuestionList && activeQuestionList.length > 0) ? activeQuestionList.slice() : computeActiveQuestionList();
      }
    }

    if (!currentSearchQuery) {
      // 검색어 초기화 시 모드의 본래 기본 문제 목록으로 온전히 복원 (빈 배열이면 빈 배열 유지)
      activeQuestionList = modeBaseQuestionList.slice();
    } else {
      const qLower = currentSearchQuery.toLowerCase();
      // 오답·헷갈림 보관함 안에서는 보관함만, 그 밖의 모드에서는 전체 문항을 검색
      const scopeList = (currentMode === 'wrongs' || currentMode === 'review')
        ? modeBaseQuestionList
        : window.PRACTICAL_EXAM_DB.map(x => x.id);
      activeQuestionList = scopeList.filter(id => {
        const q = QUESTION_MAP[id];
        if (!q) return false;
        return (q.title && q.title.toLowerCase().includes(qLower)) ||
               (q.question && q.question.toLowerCase().includes(qLower)) ||
               (q.subject && q.subject.toLowerCase().includes(qLower)) ||
               (q.id && q.id.toLowerCase().includes(qLower)) ||
               (q.cheatSheetSummary && q.cheatSheetSummary.toLowerCase().includes(qLower)) ||
               (q.modelAnswer && q.modelAnswer.toLowerCase().includes(qLower)) ||
               (q.rounds && q.rounds.some(r => r.includes(qLower)));
      });
    }

    currentActiveIndex = 0;
    savePracticalSession();
    renderPracticalMatrix();
    renderCurrentPracticalQuestion();
    updateFilterUIControls();
    updatePracticalStatsUI();
  }

  window.clearPracticalSearch = function() {
    const input = document.getElementById('prac-search-input');
    if (input) input.value = '';
    handlePracticalSearch('');
  };

  function updateHeaderModeBadge() {
  const badge = document.getElementById('prac-header-mode-badge');
  if (!badge) return;

  let modeName = '오늘의 10문제';
  if (currentMode === 'pdf_core') modeName = '기출 서술형 모아보기';
  else if (currentMode === 'frequent') modeName = currentFreqThreshold + '회 이상 기출';
  else if (currentMode === 'round') modeName = '20' + currentRoundFilter.replace('-', '년 ') + '회 서술형 기출';
  else if (currentMode === 'wrongs') modeName = '오답 다시 풀기';
  else if (currentMode === 'review') modeName = '헷갈림 복습';
  else if (currentMode === 'all') modeName = '전체 문항 풀기';
  else if (currentMode === 'custom') modeName = currentCustomLabel || '맞춤 문제';

  const totNum = activeQuestionList.length;
  if (totNum === 0) {
    badge.textContent = modeName + ' · 0문항';
  } else {
    const curNum = currentActiveIndex + 1;
    badge.textContent = modeName + ' · ' + curNum + ' / ' + totNum;
  }
}

  function updateFilterUIControls() {
  const btnToday10 = document.getElementById('prac-top-btn-today10');
  const btnWrongs = document.getElementById('prac-top-btn-wrongs');
  const btnReview = document.getElementById('prac-top-btn-review');

  if (btnToday10) {
    if (currentMode === 'today10') btnToday10.classList.add('is-active');
    else btnToday10.classList.remove('is-active');
  }
  if (btnWrongs) {
    if (currentMode === 'wrongs') btnWrongs.classList.add('is-active');
    else btnWrongs.classList.remove('is-active');
  }
  if (btnReview) {
    if (currentMode === 'review') btnReview.classList.add('is-active');
    else btnReview.classList.remove('is-active');
  }

  // 모드 카드 선택 상태
  ['pdf_core', 'frequent', 'round', 'all'].forEach(m => {
    const el = document.getElementById('prac-mode-card-' + m);
    if (el) {
      if (currentMode === m) el.classList.add('is-active');
      else el.classList.remove('is-active');
    }
  });

  // [복원] 회차 및 빈도 셀렉트 박스 값 동기화
  const roundSelect = document.getElementById('prac-round-select');
  if (roundSelect) roundSelect.value = currentRoundFilter;

  const freqSelect = document.getElementById('prac-freq-select');
  if (freqSelect) freqSelect.value = String(currentFreqThreshold);
}

  // Render Matrix of questions with 48px Touch Targets
  function renderPracticalMatrix() {
  const container = document.getElementById('prac-matrix-container');
  if (!container) return;

  if (isPracticalSessionUnrecoverable) {
    container.innerHTML = '<div class="prac-matrix-empty">이전 문제 묶음 복원 대기 중입니다.</div>';
    return;
  }

  const progress = getPracProgress();
  const wrongs = getPracWrongs();
  const reviewTags = getPracReviewTags();

  const currentItem = activeQuestionList[currentActiveIndex];
  const currentQId = (currentItem && typeof currentItem === 'object') ? currentItem.id : currentItem;

  // 번호판 제목: 현재 모드에 맞게 동적 변경
  let modeTitle = '문항 번호판';
  if (currentMode === 'today10') modeTitle = '오늘의 10문제';
  else if (currentMode === 'wrongs') modeTitle = '오답 복습';
  else if (currentMode === 'review') modeTitle = '헷갈림 복습';
  else if (currentMode === 'pdf_core') modeTitle = '기출 서술형 모아보기';
  else if (currentMode === 'frequent') modeTitle = currentFreqThreshold + '회 이상 기출';
  else if (currentMode === 'round') modeTitle = '20' + currentRoundFilter.replace('-', '년 ') + '회 기출';
  else if (currentMode === 'all') modeTitle = '전체 문항';
  else if (currentMode === 'custom') modeTitle = currentCustomLabel || '맞춤 문제';

  const titleEl = document.querySelector('.prac-matrix-title');
  if (titleEl) titleEl.textContent = modeTitle;

  // 풀이 완료 개수 계산 (현재 목록 기준)
  const solvedCount = activeQuestionList.filter(item => {
    const qId = (item && typeof item === 'object') ? item.id : item;
    const p = progress[qId];
    return p && p.solved;
  }).length;
  const totalCount = activeQuestionList.length;

  const countDisp = document.getElementById('prac-matrix-count-disp');
  if (countDisp) {
    countDisp.textContent = solvedCount + ' / ' + totalCount + ' 완료';
  }

  if (activeQuestionList.length === 0) {
    container.innerHTML = '<div class="prac-matrix-empty">해당 조건에 일치하는 문제가 없습니다.</div>';
    return;
  }

  let matrixHtml = '';
  activeQuestionList.forEach((item, idx) => {
    const q = (item && typeof item === 'object') ? item : QUESTION_MAP[item];
    if (!q) return;

    const qId = q.id;
    const num = idx + 1;
    const prog = progress[qId];
    const isPendingSelf = !!(prog && prog.selfPending);
    const isWrong = !isPendingSelf && (wrongs.includes(qId) || (prog && prog.solved && !prog.isCorrect));
    const isCorrect = prog && prog.solved && prog.isCorrect;
    const isCurrent = (qId === currentQId);

    let stateClass = '';
    let statusIcon = '';
    let statusLabel = '미풀이';

    if (isCorrect) {
      stateClass = 'is-correct';
      statusIcon = '✓';
      statusLabel = '정답';
    } else if (isWrong) {
      stateClass = 'is-wrong';
      statusIcon = '✕';
      statusLabel = '오답';
    } else if (isPendingSelf) {
      statusIcon = '?';
      statusLabel = '판정 대기';
    }

    const currentClass = isCurrent ? 'is-current' : '';
    const isConfused = reviewTags.includes(qId);
    const confusedDot = isConfused ? '<span class="prac-matrix-confused-dot" title="헷갈림 문항"></span>' : '';
    const confusedClass = isConfused ? 'is-confused' : '';

    const ariaLabel = '문제 ' + num + ', ' + statusLabel + (isCurrent ? ', 현재 문제' : '') + (isConfused ? ', 헷갈림 표시됨' : '');
    const roundLabel = (q.rounds && q.rounds.length > 0) ? q.rounds.join(',') : (q.isPdfCore ? '핵심족보' : '자체제작');
    const tooltip = num + '번: ' + escapeHtml(q.title || q.subject) + ' (' + q.typeLabel + ' · ' + roundLabel + ' · ' + statusLabel + (isConfused ? ' · 헷갈림' : '') + ')';

    matrixHtml += '<button type="button" onclick="window.jumpToPracticalQuestion(\'' + qId + '\')" class="prac-matrix-btn ' + stateClass + ' ' + currentClass + ' ' + confusedClass + '" aria-label="' + ariaLabel + '" title="' + tooltip + '">' +
             confusedDot +
             '<span class="prac-matrix-num prac-num">' + num + '</span>' +
             (statusIcon ? '<span class="prac-matrix-mark" aria-hidden="true">' + statusIcon + '</span>' : '') +
           '</button>';
  });

  container.innerHTML = matrixHtml;
}

  // Input Handlers for Auto-Save
  window.handleDescInput = function(val) {
    const item = activeQuestionList[currentActiveIndex];
    const qId = (item && typeof item === 'object') ? item.id : item;
    if (qId) savePracticalDraft(qId, val);
  };

  window.handleCalcInput = function() {};
  window.handleCpmInput = function() {};

  // Render Current Question Workspace (최상단 중심 배치)
  function renderCurrentPracticalQuestion() {
  const card = document.getElementById('prac-workspace-card');
  if (!card) return;

  updateHeaderModeBadge();

  if (isPracticalSessionUnrecoverable) {
    card.innerHTML = `
      <div style="text-align:center; padding:40px 20px; background:#fffbeb; border:1px solid #fde68a; border-radius:12px; margin:8px 0;">
        <i class="fa-solid fa-triangle-exclamation" style="font-size:36px; color:#d97706; margin-bottom:12px;"></i>
        <h3 style="font-size:17px; font-weight:700; color:#92400e; margin-bottom:8px;">이전 문제 묶음을 복원할 수 없습니다</h3>
        <p style="font-size:13px; color:#78350f; margin-bottom:20px; line-height:1.6;">
          저장된 문제 묶음 정보가 오래되었거나 만료되어 이전 목록을 온전히 불러올 수 없습니다.<br>
          기존에 작성 중이던 답안과 오답 기록은 안전하게 보존되어 있으니 안심하세요.
        </p>
        <div style="display:flex; justify-content:center; gap:8px;">
          <button type="button" onclick="isPracticalSessionUnrecoverable = false; window.startPracticalMode('today10', { forceNewSet: true });" class="prac-btn-primary">
            새 오늘의 10문제 시작
          </button>
          <button type="button" onclick="isPracticalSessionUnrecoverable = false; window.startPracticalMode('all');" class="prac-btn-secondary">
            전체 문항 보기
          </button>
        </div>
      </div>
    `;
    return;
  }

  if (!activeQuestionList || activeQuestionList.length === 0) {
    let emptyIcon = '<i class="fa-solid fa-folder-open" style="font-size:36px; color:#94a3b8; margin-bottom:12px;"></i>';
    let emptyTitle = '해당하는 문제가 없습니다';
    let emptyDesc = '선택한 필터 조건이나 검색어에 일치하는 문항이 없습니다.';
    let primaryBtnText = '전체 ' + ((window.PRACTICAL_EXAM_DB && Array.isArray(window.PRACTICAL_EXAM_DB)) ? window.PRACTICAL_EXAM_DB.length : 347) + '문제 보기';
    let primaryAction = "window.startPracticalMode('all')";
    let secondaryBtnHtml = '';

    const searchInput = document.getElementById('prac-search-input');
    const searchVal = (searchInput && searchInput.value.trim().length > 0) ? searchInput.value.trim() : (currentSearchQuery || '');
    const hasSearch = searchVal.length > 0;

    if (hasSearch) {
      emptyIcon = '<i class="fa-solid fa-magnifying-glass" style="font-size:36px; color:#94a3b8; margin-bottom:12px;"></i>';
      emptyTitle = '검색 결과가 없습니다';
      emptyDesc = '현재 학습 모드 내에서 \'' + escapeHtml(searchVal) + '\' 검색어와 일치하는 문제가 없습니다.';
      primaryBtnText = '검색어 지우기';
      primaryAction = "window.clearPracticalSearch()";
    } else if (currentMode === 'wrongs') {
      emptyIcon = '<i class="fa-solid fa-circle-check" style="font-size:36px; color:#0F766E; margin-bottom:12px;"></i>';
      emptyTitle = '등록된 오답이 없습니다';
      emptyDesc = '문제를 풀고 채점 시 틀린 문제는 여기에 자동으로 모입니다. 현재 모든 문제를 맞혔거나 아직 풀지 않은 상태입니다.';
      primaryBtnText = '오늘의 10문제 풀기';
      primaryAction = "window.startPracticalMode('today10')";
      secondaryBtnHtml = '<button type="button" onclick="window.startPracticalMode(\'all\')" class="prac-btn-secondary">전체 문항 둘러보기</button>';
    } else if (currentMode === 'review') {
      emptyIcon = '<i class="fa-solid fa-bookmark" style="font-size:36px; color:#64748B; margin-bottom:12px;"></i>';
      emptyTitle = '헷갈림으로 등록된 문제가 없습니다';
      emptyDesc = '복습이 필요한 문제 상단의 [헷갈림] 버튼을 누르면 이 보관함에 저장되어 언제든 따로 모아 복습할 수 있습니다.';
      primaryBtnText = '오늘의 10문제 풀기';
      primaryAction = "window.startPracticalMode('today10')";
      secondaryBtnHtml = '<button type="button" onclick="window.startPracticalMode(\'all\')" class="prac-btn-secondary">전체 문항 둘러보기</button>';
    }

    card.innerHTML = `
      <div style="text-align:center; padding:48px 20px; background:#f8fafc; border:1px solid #e2e8f0; border-radius:12px; margin:8px 0;">
        ${emptyIcon}
        <h3 style="font-size:17px; font-weight:700; color:#0f172a; margin-bottom:8px;">${emptyTitle}</h3>
        <p style="font-size:13px; color:#64748b; margin-bottom:20px; line-height:1.6;">${emptyDesc}</p>
        <div style="display:flex; justify-content:center; gap:8px;">
          <button type="button" onclick="${primaryAction}" class="prac-btn-primary">
            ${primaryBtnText}
          </button>
          ${secondaryBtnHtml}
        </div>
      </div>
    `;
    return;
  }

  const item = activeQuestionList[currentActiveIndex];
  const q = (item && typeof item === 'object') ? item : (QUESTION_MAP[item] || window.PRACTICAL_EXAM_DB[0]);
  if (!q) return;

  const qId = q.id;
  setLastQuestionId(q.id);
  savePracticalSession();

  const progress = getPracProgress();
  const userRec = progress[q.id] || null;
  const inReviewMode = (currentMode === 'wrongs' || currentMode === 'review');
  const isSolved = !!(userRec && userRec.solved);
  const isCorrect = isSolved && !!userRec.isCorrect;
  const isRevealed = !!sessionRevealed[q.id];

  // Status Badge
  let statusBadge = '<span class="prac-status">미풀이</span>';
  if (isSolved && userRec.selfPending) {
    statusBadge = '<span class="prac-status">판정 대기</span>';
  } else if (isSolved) {
    if (isCorrect) {
      statusBadge = '<span class="prac-status is-correct">✓ 정답</span>';
    } else {
      statusBadge = '<span class="prac-status is-wrong">✕ 오답</span>';
    }
  }

  const reviewTags = getPracReviewTags();
  const isConfused = reviewTags.includes(q.id);
  const reviewBtnHtml = '<button type="button" onclick="window.togglePracticalReviewTag(\'' + q.id + '\')" class="prac-btn-review ' + (isConfused ? 'is-active' : '') + '" title="헷갈리거나 복습이 필요한 문제로 표시">' +
    '<i class="fa-solid fa-bookmark"></i> ' + (isConfused ? '헷갈림 해제' : '헷갈림') +
    '</button>';

  // Source Metadata
  let sourceMetaHtml = '';
  if (q.rounds && q.rounds.length > 0 && q.rounds[0] !== '핵심족보') {
    const roundsList = q.rounds.map(r => '20' + r.replace('-', '년 ') + '회').join(', ');
    sourceMetaHtml = '<details class="prac-source"><summary><i class="fa-solid fa-clock-rotate-left"></i> 기출 출제 ' + q.rounds.length + '회 이력 보기 ▾</summary><div class="prac-source-body">' + roundsList + ' 출제 복기 문항</div></details>';
  } else if (q.isExpected) {
    sourceMetaHtml = '<div class="prac-source-wrap"><span class="prac-q-badge" title="기출 이력이 확인되지 않은 연습용 예상문제입니다"><i class="fa-solid fa-lightbulb"></i> 예상문제 (기출 아님)</span></div>';
  } else {
    sourceMetaHtml = '<div class="prac-source-wrap"><span class="prac-q-badge"><i class="fa-solid fa-award"></i> 자체 제작 실기 연습</span></div>';
  }
  sourceMetaHtml += '<button type="button" class="prac-report-btn" onclick="window.reportPracticalQuestion(\'' + q.id + '\')" title="문제나 모범답안이 이상하면 알려 주세요"><i class="fa-regular fa-flag"></i> 답이 이상해요</button>';

  const currentIdxDisp = currentActiveIndex + 1;
  const totalDisp = activeQuestionList.length;

  // Retrieve Draft if present
  const drafts = getPracDrafts();
  const draftVal = drafts[q.id];
  const hasDraft = (draftVal !== undefined && draftVal !== null);

  let html = '';

  // 1. Workspace Header Meta Line
  html += '<div class="prac-meta-bar">';
  html += '  <div class="prac-meta-left">';
  html += '    <span class="prac-q-pos prac-num">문제 ' + String(currentIdxDisp).padStart(2, '0') + '</span>';
  html += '    <span class="prac-q-badge">' + escapeHtml(q.subject) + '</span>';
  html += '    <span class="prac-q-badge">' + q.typeLabel + '</span>';
  html += '    ' + statusBadge;
  html += '    ' + reviewBtnHtml;
  html += '  </div>';

  // Mini Navigation at Top
  html += '  <div class="prac-meta-nav">';
  html += '    <button type="button" onclick="window.prevPracticalQuestion()" class="prac-btn-secondary prac-btn-sm" ' + (currentActiveIndex === 0 ? 'disabled' : '') + ' aria-label="이전 문제">';
  html += '      <i class="fa-solid fa-chevron-left"></i> 이전';
  html += '    </button>';
  html += '    <span class="prac-pos prac-num">' + currentIdxDisp + ' / ' + totalDisp + '</span>';
  html += '    <button type="button" onclick="window.nextPracticalQuestion()" class="prac-btn-secondary prac-btn-sm" ' + (currentActiveIndex === activeQuestionList.length - 1 ? 'disabled' : '') + ' aria-label="다음 문제">';
  html += '      다음 <i class="fa-solid fa-chevron-right"></i>';
  html += '    </button>';
  html += '  </div>';
  html += '</div>';

  // 2. Question Content (q.title 중복 배제 -> q.question 본문 직관적 배치)
  html += '<div class="prac-q-box">';
  html += '  <p class="prac-q-prompt">' + escapeHtml(q.question) + '</p>';
  html += '</div>';
  html += sourceMetaHtml;

  // 3. Input Section (단답·서술형 답안 작성)
  html += '<div class="prac-answer-section">';
  const prevVal = hasDraft ? draftVal : ((userRec && userRec.userAnswer) ? userRec.userAnswer : '');
  
  let inputHint = '항목마다 줄을 바꿔 입력하세요.';
  let inputPlaceholder = '암기한 핵심 내용을 항목별로 입력하세요.\n예:\n1. 첫 번째 항목\n2. 두 번째 항목';
  let typeBannerHtml = '';
  
  if (q.gradingType === 'sequence') {
    inputHint = '숫자를 화살표(->) 또는 쉼표(,)로 순서대로 입력하세요.';
    inputPlaceholder = '순서대로 번호를 입력하세요 (예: 1 -> 2 -> 3 또는 1, 2, 3)';
    typeBannerHtml = '<div style="margin-bottom:8px; padding:6px 12px; background:#f0fdf4; border:1px solid #bbf7d0; border-radius:6px; font-size:12.5px; color:#166534;"><i class="fa-solid fa-arrow-down-1-9"></i> <strong>순서 나열 문항:</strong> 요구된 시공 또는 시험 순서대로 번호를 나열하세요.</div>';
  } else if (q.gradingType === 'self') {
    inputHint = '내 말로 써 본 뒤 모범답안과 비교해 스스로 판정합니다.';
    inputPlaceholder = '핵심 용어가 들어가도록 한두 문장으로 써 보세요.';
    typeBannerHtml = '<div style="margin-bottom:8px; padding:6px 12px; background:#F8FAFC; border:1px solid #E2E8F0; border-radius:6px; font-size:12.5px; color:#334155;"><i class="fa-solid fa-scale-balanced"></i> <strong>정의·설명 문항:</strong> 표현이 달라도 핵심이 맞으면 정답입니다. 채점하기를 누르면 모범답안과 비교해 직접 판정합니다.</div>';
  } else if (q.gradingType === 'paired') {
    inputHint = '각 항목별 번호나 명칭을 붙여 줄바꿈(또는 쉼표)으로 입력하세요.';
    inputPlaceholder = '각 항목 번호나 명칭에 맞추어 입력하세요.\n예:\n1. 항목 내용\n2. 항목 내용';
    typeBannerHtml = '<div style="margin-bottom:8px; padding:6px 12px; background:#eff6ff; border:1px solid #bfdbfe; border-radius:6px; font-size:12.5px; color:#1e40af;"><i class="fa-solid fa-table-list"></i> <strong>대응·빈칸 문항:</strong> 문제에서 요구한 위치나 기호에 맞추어 항목별로 입력하세요.</div>';
  }

  html += '  <div class="prac-answer-header">';
  html += '    <label for="prac-input-desc" class="prac-answer-label">답안 입력</label>';
  html += '    <span class="prac-input-guide-text">' + inputHint + '</span>';
  html += '  </div>';

  html += '  ' + typeBannerHtml;
  html += '  <textarea id="prac-input-desc" class="prac-input-area" oninput="window.handleDescInput(this.value)" placeholder="' + inputPlaceholder + '">' + escapeHtml(prevVal) + '</textarea>';

  html += '  <div class="prac-submit-row">';
  html += '    <span id="prac-draft-status" class="prac-draft-status">' + (hasDraft ? '작성 중인 답안이 임시 저장되어 있습니다.' : '') + '</span>';
  html += '    <div class="prac-submit-actions">';
  if (!isSolved) {
    html += '      <button type="button" onclick="window.revealAnswerDirectly()" class="prac-btn-secondary">';
    html += '        <i class="fa-solid fa-eye"></i> 모범답안 바로 확인';
    html += '      </button>';
  }
  html += '      <button type="button" onclick="window.submitPracticalAnswer()" class="prac-btn-primary">';
  html += '        <i class="fa-solid fa-check" aria-hidden="true"></i> 채점하기';
  html += '      </button>';
  html += '    </div>';
  html += '  </div>';
  html += '</div>';

  // 4. Result & Explanation Panel (제출 후 또는 사전 열람 시 표시)
  if (isSolved || isRevealed) {
    html += renderResultExplanationPanel(q, userRec, isRevealed && !isSolved);
  }

  // 5. Bottom Navigation
  html += '<div class="prac-bottom-nav">';
  html += '  <button type="button" onclick="window.prevPracticalQuestion()" class="prac-btn-secondary" ' + (currentActiveIndex === 0 ? 'disabled' : '') + '>';
  html += '    <i class="fa-solid fa-chevron-left"></i> 이전 문제';
  html += '  </button>';
  html += '  <span class="prac-pos prac-num">' + currentIdxDisp + ' / ' + totalDisp + '</span>';
  html += '  <button type="button" onclick="window.nextPracticalQuestion()" class="prac-btn-primary ' + (isSolved ? 'is-emph' : '') + '" ' + (currentActiveIndex === activeQuestionList.length - 1 ? 'disabled' : '') + '>';
  html += '    다음 문제 <i class="fa-solid fa-chevron-right"></i>';
  html += '  </button>';
  html += '</div>';

  card.innerHTML = html;
}

  // Result & Explanation Panel Generator
  function renderResultExplanationPanel(q, userRec, isOnlyRevealed) {
  // isOnlyRevealed가 true이면 단순 모범답안 사전 열람 상태
  const isSolved = !isOnlyRevealed && !!(userRec && userRec.solved);
  const isCorrect = isSolved && !!(userRec && userRec.isCorrect);

  let rootClass = 'prac-result';
  if (isSolved) {
    rootClass += (isCorrect ? ' is-correct' : ' is-wrong');
  } else {
    rootClass += ' is-revealed';
  }

  const isSelfPending = isSolved && !!(userRec && userRec.selfPending);
  if (isSelfPending) rootClass = 'prac-result is-revealed';
  let out = '<div id="prac-result-panel" class="' + rootClass + '" tabindex="-1">';

  // 판정 헤더
  out += '<div class="prac-verdict">';
  if (isSelfPending) {
    out += '  <div class="prac-verdict-tag" style="color:var(--prac-color-navy);"><i class="fa-solid fa-scale-balanced"></i> <span>스스로 판정: 아래 모범답안과 내 답을 비교해 보세요</span></div>';
    out += '  <div class="prac-result-actions">';
    out += '    <button type="button" onclick="window.setPracticalSelfVerdict(\'' + q.id + '\', true)" class="prac-btn-primary prac-btn-sm"><i class="fa-solid fa-check"></i> 핵심을 맞게 썼어요</button>';
    out += '    <button type="button" onclick="window.setPracticalSelfVerdict(\'' + q.id + '\', false)" class="prac-btn-secondary prac-btn-sm"><i class="fa-solid fa-rotate-left"></i> 다시 볼게요 (오답노트)</button>';
    out += '  </div>';
  } else if (isSolved) {
    out += '  <div class="prac-verdict-tag ' + (isCorrect ? 'is-correct' : 'is-wrong') + '">';
    out += '    <i class="fa-solid ' + (isCorrect ? 'fa-circle-check' : 'fa-circle-xmark') + '"></i> ';
    if (isCorrect) {
      out += '    <span>' + (userRec.userOverride ? '사용자 직접 판정: 정답으로 인정됨' : '자동 채점: 요구 항목 충족 (정답)') + '</span>';
    } else {
      out += '    <span>' + (userRec.userOverride ? '사용자 직접 판정: 오답으로 재분류됨' : '자동 채점: 보완 필요 (오답)') + '</span>';
    }
    out += '  </div>';

    // 수동 판정 변경 버튼은 실제 채점 기록이 있을 때만 제공!
    out += '  <div class="prac-result-actions">';
    if (q.type === 'desc') {
      out += '    <button type="button" onclick="window.toggleUserPracticalOverride(\'' + q.id + '\')" class="prac-btn-secondary prac-btn-sm">';
      out += '      <i class="fa-solid ' + (isCorrect ? 'fa-xmark' : 'fa-check') + '"></i> ' + (isCorrect ? '오답으로 직접 변경' : '모범답안과 대조 후 정답 인정');
      out += '    </button>';
    }
    out += '    <button type="button" onclick="window.resetCurrentPracticalQuestion(\'' + q.id + '\')" class="prac-btn-secondary prac-btn-sm">';
    out += '      <i class="fa-solid fa-rotate-left"></i> 다시 풀기';
    out += '    </button>';
    out += '  </div>';
  } else {
    // 단순 모범답안 사전 열람 상태: 판정 배너나 수동 변경 버튼 미제공
    out += '  <div class="prac-verdict-tag" style="color:var(--prac-color-navy);">';
    out += '    <i class="fa-solid fa-eye"></i> ';
    out += '    <span>모범답안 사전 열람 (미채점 상태)</span>';
    out += '  </div>';
    out += '  <span style="font-size:12px; color:var(--prac-text-muted);">답안을 입력창에 작성한 뒤 [채점하기]를 누르면 채점 결과가 기록됩니다.</span>';
  }
  out += '</div>';

  // Criteria Analysis for Desc (실제 채점 기록이 있고 gradeResult가 있을 때만 출력)
  if (isSolved && q.type === 'desc' && q.gradingType !== 'self' && userRec && userRec.gradeResult) {
    const gr = userRec.gradeResult;
    const isMet = gr.count >= gr.target;
    out += '<div style="margin-top:14px;">';
    out += '  <p style="font-size:13px; font-weight:700; color:var(--prac-text-head); margin:0 0 6px 0;">핵심 항목 대조 (요구 ' + gr.target + '개 중 ' + gr.count + '개 충족):</p>';
    out += '  <div class="prac-chip-list">';

    (gr.matched || []).forEach(m => {
      out += '    <span class="prac-chip is-hit"><i class="fa-solid fa-check"></i> ' + escapeHtml(m) + '</span>';
    });

    if (isMet) {
      (gr.missed || []).forEach(m => {
        out += '    <span class="prac-chip is-extra" title="추가로 인정 가능한 답안"><i class="fa-regular fa-circle"></i> ' + escapeHtml(m) + '</span>';
      });
    } else {
      (gr.missed || []).forEach(m => {
        out += '    <span class="prac-chip is-miss"><i class="fa-solid fa-xmark"></i> ' + escapeHtml(m) + '</span>';
      });
    }
    out += '  </div>';
    if (isMet && gr.missed && gr.missed.length > 0) {
      out += '  <p style="margin-top:6px; font-size:12px; color:var(--prac-text-muted);">※ 요구 개수를 충족하였으므로 회색 항목은 추가로 인정 가능한 다른 정답 후보입니다.</p>';
    }
    out += '</div>';
  }

  // 내 답안 (서술·정의형 비교용)
  if (isSolved && userRec && userRec.userAnswer && (q.gradingType === 'self' || userRec.selfPending)) {
    out += '<div style="margin-top:12px; padding:10px 14px; background:#F8FAFC; border:1px solid #E2E8F0; border-radius:6px;">';
    out += '  <p style="font-size:12px; font-weight:700; color:#334155; margin:0 0 4px 0;"><i class="fa-solid fa-pen"></i> 내가 쓴 답</p>';
    out += '  <p style="font-size:var(--prac-fs-expl); color:#0F172A; margin:0; line-height:1.55; white-space:pre-wrap;">' + escapeHtml(userRec.userAnswer) + '</p>';
    out += '</div>';
  }

  // Flashcard cheat sheet note (if present)
  if (q.cheatSheetSummary) {
    out += '<div style="margin-top:12px; padding:10px 14px; background:#FEFCE8; border:1px solid #FEF08A; border-radius:6px;">';
    out += '  <p style="font-size:12px; font-weight:700; color:#854D0E; margin:0 0 4px 0;"><i class="fa-solid fa-key"></i> 핵심 암기 키워드</p>';
    out += '  <p style="font-size:var(--prac-fs-expl); font-weight:700; color:#713F12; margin:0; line-height:1.5;">' + escapeHtml(q.cheatSheetSummary) + '</p>';
    out += '</div>';
  }

  // Model Answer & Explanation
  out += '<div class="prac-expl-block">';
  out += '  <h4 class="prac-expl-title"><i class="fa-solid fa-book-open"></i> 공식 모범답안 및 해설</h4>';
  out += '  <div class="prac-model-answer-box">' + escapeHtml(q.modelAnswer || q.answer) + '</div>';
  if (q.explanation) {
    out += '  <p class="prac-expl-text">' + escapeHtml(q.explanation) + '</p>';
  }
  if (isSolved && q.gradingType !== 'self') {
    out += '  <p class="prac-disclaimer-text">※ 본 자동 채점은 핵심 키워드 일치 여부 자가진단 참고용입니다. 표현 방식이 다르더라도 핵심 내용이 맞다면 상단의 [모범답안과 대조 후 정답 인정] 버튼을 눌러 상태를 직접 변경할 수 있습니다.</p>';
  }
  out += '</div>';
  if (typeof window.cnMalddaResultExtra === 'function') { try { out += window.cnMalddaResultExtra(q, userRec, isSolved); } catch (e) {} }

  out += '</div>';
  return out;
}

  // Submit Answer
  function submitPracticalAnswer() {
  const item = activeQuestionList[currentActiveIndex];
  const q = (item && typeof item === 'object') ? item : QUESTION_MAP[item];
  if (!q) return;

  const qId = q.id;
  if (qId) {
    sessionReviewAttempted[qId] = true;
    delete sessionRevealed[qId]; // 채점 시 사전 열람 상태 정리
  }

  const progress = getPracProgress();
  const wrongs = getPracWrongs();

  let isCorrect = false;
  let userAnswer = '';
  let gradeResult = null;

  const inputEl = document.getElementById('prac-input-desc');
  const text = inputEl ? inputEl.value.trim() : '';
  if (!text) {
    alert('답안을 입력해 주세요.');
    if (inputEl) inputEl.focus();
    return;
  }
  userAnswer = text;
  gradeResult = gradeDescAnswer(q, text);
  isCorrect = gradeResult.isCorrect;

  // Clear draft on successful submit
  clearPracticalDraft(q.id);

  if (gradeResult.selfPending) {
    progress[q.id] = {
      solved: true, isCorrect: false, selfPending: true, userAnswer: userAnswer,
      userOverride: false, evaluatedBy: 'self_pending', gradeResult: gradeResult, solvedAt: new Date().toISOString()
    };
    savePracProgress(progress);
    renderCurrentPracticalQuestion();
    renderPracticalMatrix();
    updatePracticalStatsUI();
    setTimeout(() => {
      const resEl = document.getElementById('prac-result-panel');
      if (resEl) resEl.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }, 50);
    return;
  }

  // Save record with evaluation type
  progress[q.id] = {
    solved: true,
    isCorrect: isCorrect,
    userAnswer: userAnswer,
    userOverride: false,
    evaluatedBy: 'auto',
    gradeResult: gradeResult,
    solvedAt: new Date().toISOString()
  };
  savePracProgress(progress);

  // Update Wrongs List
  const wIdx = wrongs.indexOf(q.id);
  if (isCorrect) {
    if (wIdx >= 0) {
      wrongs.splice(wIdx, 1);
      savePracWrongs(wrongs);
    }
  } else {
    if (wIdx < 0) {
      wrongs.push(q.id);
      savePracWrongs(wrongs);
    }
  }

  renderCurrentPracticalQuestion();
  renderPracticalMatrix();
  updatePracticalStatsUI();

  // Focus on result
  setTimeout(() => {
    const resEl = document.getElementById('prac-result-panel');
    if (resEl) {
      resEl.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }
  }, 50);
}

  // User Override Toggle (수동 정답 인정)
  function toggleUserPracticalOverride(qId) {
  const progress = getPracProgress();
  const wrongs = getPracWrongs();
  const rec = progress[qId];
  if (!rec) return;

  if (rec.isCorrect) {
    rec.isCorrect = false;
    rec.userOverride = true;
    rec.evaluatedBy = 'user_override_wrong';
    if (!wrongs.includes(qId)) {
      wrongs.push(qId);
      savePracWrongs(wrongs);
    }
    if (typeof window.showQuickToast === 'function') {
      window.showQuickToast('오답으로 재분류되었습니다. (오답노트에 추가됨)');
    }
  } else {
    rec.isCorrect = true;
    rec.userOverride = true;
    rec.evaluatedBy = 'user_override_correct';
    const wIdx = wrongs.indexOf(qId);
    if (wIdx >= 0) {
      wrongs.splice(wIdx, 1);
      savePracWrongs(wrongs);
    }
    if (typeof window.showQuickToast === 'function') {
      window.showQuickToast('정답으로 수동 인정되었습니다.');
    }
  }

  savePracProgress(progress);
  renderCurrentPracticalQuestion();
  renderPracticalMatrix();
  updatePracticalStatsUI();
}

  // Reset current question
  function resetCurrentPracticalQuestion(qId) {
  clearPracticalDraft(qId);
  if (qId && sessionReviewAttempted[qId]) {
    delete sessionReviewAttempted[qId];
  }
  if (qId && sessionRevealed[qId]) {
    delete sessionRevealed[qId];
  }
  const progress = getPracProgress();
  if (progress[qId]) {
    delete progress[qId];
    savePracProgress(progress);
  }
  renderCurrentPracticalQuestion();
  renderPracticalMatrix();
  updatePracticalStatsUI();
}

  // Navigation handlers
  function prevPracticalQuestion() {
    if (currentActiveIndex > 0) {
      currentActiveIndex--;
      savePracticalSession();
      renderCurrentPracticalQuestion();
      renderPracticalMatrix();
      scrollToWorkspace();
    }
  }

  function nextPracticalQuestion() {
    if (currentActiveIndex < activeQuestionList.length - 1) {
      currentActiveIndex++;
      savePracticalSession();
      renderCurrentPracticalQuestion();
      renderPracticalMatrix();
      scrollToWorkspace();
    }
  }

  function jumpToPracticalQuestion(qId) {
    const idx = activeQuestionList.findIndex(q => (q && q.id === qId) || q === qId);
    if (idx >= 0) {
      currentActiveIndex = idx;
    } else {
      currentMode = 'all';
      currentFilterType = 'all';
      currentFreqThreshold = 1;
      currentRoundFilter = 'all';
      currentSearchQuery = '';
      activeQuestionList = computeActiveQuestionList();
      currentActiveIndex = activeQuestionList.findIndex(q => (q && q.id === qId) || q === qId);
      if (currentActiveIndex < 0) currentActiveIndex = 0;
      updateFilterUIControls();
    }
    savePracticalSession();
    renderCurrentPracticalQuestion();
    renderPracticalMatrix();
    scrollToWorkspace();
  }

  function scrollToWorkspace() {
    const el = document.getElementById('prac-workspace-card');
    if (!el) return;
    const headerH = window.innerWidth < 640 ? 56 : 64;
    const tabNav = document.getElementById('main-tab-nav');
    const tabH = (tabNav && !tabNav.classList.contains('hidden') && window.innerWidth < 1024) ? tabNav.getBoundingClientRect().height : 0;
    const totalOffset = headerH + tabH + 14;
    const rect = el.getBoundingClientRect();
    if (rect.top < totalOffset || rect.top > window.innerHeight * 0.45) {
      const targetTop = rect.top + window.pageYOffset - totalOffset;
      window.scrollTo({ top: Math.max(0, targetTop), left: 0, behavior: 'smooth' });
    }
  }

  // Update Stats UI
  function updatePracticalStatsUI() {
  const progress = getPracProgress();
  const wrongs = getPracWrongs();
  const reviewTags = getPracReviewTags();
  const db = window.PRACTICAL_EXAM_DB || [];
  const totalDbCount = db.length || 347;

  let totalSolved = 0;
  let totalCorrect = 0;
  db.forEach(q => {
    const p = progress[q.id];
    if (p && p.solved) {
      totalSolved++;
      if (p.isCorrect) totalCorrect++;
    }
  });

  const rate = totalSolved > 0 ? Math.round((totalCorrect / totalSolved) * 100) : 0;
  const pct = Math.round((totalSolved / totalDbCount) * 100);

  // 상단 진행바 및 지표 업데이트
  const overallSolvedEl = document.getElementById('prac-overall-solved-count');
  if (overallSolvedEl) overallSolvedEl.textContent = totalSolved + ' / ' + totalDbCount;
  const overallPctEl = document.getElementById('prac-overall-pct');
  if (overallPctEl) overallPctEl.textContent = '(' + pct + '%)';
  const overallRateEl = document.getElementById('prac-overall-rate');
  if (overallRateEl) overallRateEl.textContent = rate + '%';
  const overallBarFill = document.getElementById('prac-overall-bar-fill');
  if (overallBarFill) overallBarFill.style.width = pct + '%';

  // 기존 ID 요소들도 동기화 (호환성 보장)
  const statSolved = document.getElementById('prac-stat-solved');
  if (statSolved) statSolved.textContent = totalSolved + ' / ' + totalDbCount;
  const statRate = document.getElementById('prac-stat-rate');
  if (statRate) statRate.textContent = rate + '%';
  const statWrongs = document.getElementById('prac-stat-wrongs');
  if (statWrongs) statWrongs.textContent = String(wrongs.length);

  // 툴바 버튼 텍스트 업데이트 (이모지 제거)
  const topWrongs = document.getElementById('prac-top-wrongs-text');
  if (topWrongs) topWrongs.textContent = '오답 (' + wrongs.length + ')';
  const topReview = document.getElementById('prac-top-review-text');
  if (topReview) topReview.textContent = '헷갈림 (' + reviewTags.length + ')';
}
  window.updatePracticalStatsUI = updatePracticalStatsUI;

  // Reset all progress
  function resetPracticalProgress() {
    if (!confirm('실기 연습 풀이 기록, 오답 노트, 작성 중인 답안을 모두 초기화하시겠습니까?')) return;
    savePracProgress({});
    savePracWrongs([]);
    try {
      safeStorage.removeItem('civil_nav_prac_drafts');
      safeStorage.removeItem('civil_nav_prac_last_session');
    } catch(e) {}
    setLastQuestionId('prac_maldda_001');
    window.startPracticalMode('today10', { forceNewSet: true });
    alert('실기 연습 기록이 초기화되었습니다.');
  }

  // Initialization: Checks active session first! (Never overwrites on refresh!)
  function initPracticalExamView() {
    const roundSelect = document.getElementById('prac-round-select');
    if (roundSelect && roundSelect.children.length <= 1) {
      const countsByRound = {};
      window.PRACTICAL_EXAM_DB.forEach(q => {
        (q.rounds || []).forEach(r => countsByRound[r] = (countsByRound[r] || 0) + 1);
      });

      window.PRACTICAL_EXAM_ROUNDS.forEach(r => {
        const opt = document.createElement('option');
        opt.value = r;
        opt.textContent = '20' + r.replace('-', '년 ') + '회 (' + (countsByRound[r] || 0) + '문항)';
        roundSelect.appendChild(opt);
      });
    }

    const pdfCountEl = document.getElementById('prac-count-pdf');
    if (pdfCountEl) {
      const n = window.PRACTICAL_EXAM_DB.filter(q => q.isPdfCore).length;
      pdfCountEl.textContent = String(n);
    }
    const freq2CountEl = document.getElementById('prac-count-freq2');
    if (freq2CountEl) {
      const n = window.PRACTICAL_EXAM_DB.filter(q => (q.frequency || 1) >= 2).length;
      freq2CountEl.textContent = String(n);
    }
    const roundsCountEl = document.getElementById('prac-count-rounds');
    if (roundsCountEl) {
      roundsCountEl.textContent = String(window.PRACTICAL_EXAM_ROUNDS.length);
    }

    restorePracFontSize();

    // [v21] Dynamic total question count binding across UI
    const totalDbCount = (window.PRACTICAL_EXAM_DB && Array.isArray(window.PRACTICAL_EXAM_DB)) ? window.PRACTICAL_EXAM_DB.length : 347;
    document.querySelectorAll('.dyn-total-q-count').forEach(el => el.textContent = String(totalDbCount));
    const totalHeaderEl = document.getElementById('prac-count-total-header');
    if (totalHeaderEl) totalHeaderEl.textContent = String(totalDbCount);
    const allModeEl = document.getElementById('prac-count-all-mode');
    if (allModeEl) allModeEl.textContent = String(totalDbCount);
    const footerEl = document.getElementById('prac-count-footer');
    if (footerEl) footerEl.textContent = String(totalDbCount);

    // Check if URL specifies a filter or mode, or if there is a saved session to resume
    const currentHash = window.location.hash || '';
    if (currentHash.includes('type=desc') && typeof filterPracticalType === 'function') {
      filterPracticalType('desc');
    } else if (currentHash.includes('mode=wrongs') && typeof startPracticalMode === 'function') {
      startPracticalMode('wrongs');
    } else if (currentHash.includes('mode=review') && typeof startPracticalMode === 'function') {
      startPracticalMode('review');
    } else if (currentHash.includes('mode=today10') && typeof startPracticalMode === 'function') {
      startPracticalMode('today10');
    } else if (currentHash.includes('round=') && typeof filterPracticalRound === 'function') {
      const match = currentHash.match(/round=([a-zA-Z0-9_-]+)/);
      const requestedRound = match ? match[1] : '';
      if (isValidPracticalRound(requestedRound) && requestedRound !== 'all') {
        filterPracticalRound(requestedRound);
      } else {
        alert('유효하지 않은 출제 회차입니다. 전체 문제로 시작합니다.');
        startPracticalMode('all');
      }
    } else {
      const hasPriorSession = resumePracticalSession({ silent: true });
      if (!hasPriorSession) {
        // First visit: start 'today10'
        window.startPracticalMode('today10');
      }
    }
    if (window.history && typeof window.history.replaceState === 'function' && (window.location.hash || '').startsWith('#/learn/practical?')) {
      window.history.replaceState(null, '', '#/learn/practical');
    }
  }

  // ==========================================
  // [v19 NEW] 나만의 파이널 벼락치기 오답노트 A4 인쇄 / PDF 출력
  // ==========================================
  function openPracticalPrintModal(prefScope) {
    const modal = document.getElementById('prac-print-modal');
    if (!modal) return;

    modal.classList.remove('hidden');

    const wrongs = getPracWrongs();
    const reviewTags = getPracReviewTags();
    const combinedSet = new Set([...wrongs, ...reviewTags]);

    // 카운트 배지 갱신
    const cntCombined = document.getElementById('prac-print-cnt-combined');
    if (cntCombined) cntCombined.textContent = String(combinedSet.size);
    const cntWrongs = document.getElementById('prac-print-cnt-wrongs');
    if (cntWrongs) cntWrongs.textContent = String(wrongs.length);
    const cntReview = document.getElementById('prac-print-cnt-review');
    if (cntReview) cntReview.textContent = String(reviewTags.length);

    // 기본 스코프 자동 결정
    let targetScope = prefScope;
    if (!targetScope) {
      if (currentMode === 'wrongs' && wrongs.length > 0) {
        targetScope = 'wrongs';
      } else if (currentMode === 'review' && reviewTags.length > 0) {
        targetScope = 'review';
      } else if (combinedSet.size > 0) {
        targetScope = 'combined';
      } else {
        // 오답/헷갈림이 둘 다 없으면 빈출 족보 20제 자동 추천
        targetScope = 'top20';
      }
    }

    const radios = document.querySelectorAll('input[name="prac-print-scope"]');
    radios.forEach(r => {
      r.checked = (r.value === targetScope);
    });

    updatePracticalPrintPreview();

    // ESC 닫기 및 Ctrl+P 단축키 등록
    if (window._pracPrintEscHandler) {
      window.removeEventListener('keydown', window._pracPrintEscHandler);
    }
    window._pracPrintEscHandler = function(e) {
      if (e.key === 'Escape') {
        closePracticalPrintModal();
      } else if ((e.ctrlKey || e.metaKey) && (e.key === 'p' || e.key === 'P')) {
        e.preventDefault();
        printPracticalNotes();
      }
    };
    window.addEventListener('keydown', window._pracPrintEscHandler);
  }

  function closePracticalPrintModal() {
    const modal = document.getElementById('prac-print-modal');
    if (modal) modal.classList.add('hidden');
    document.body.classList.remove('prac-notes-print-mode');
    if (window._pracPrintEscHandler) {
      window.removeEventListener('keydown', window._pracPrintEscHandler);
      window._pracPrintEscHandler = null;
    }
  }

  function updatePracticalPrintPreview() {
  const paper = document.getElementById('prac-print-paper');
  if (!paper) return;

  const scopeRadio = document.querySelector('input[name="prac-print-scope"]:checked');
  const scope = scopeRadio ? scopeRadio.value : 'combined';

  const showAnswersEl = document.getElementById('prac-print-opt-answers');
  const showAnswers = showAnswersEl ? showAnswersEl.checked : true;

  const compactEl = document.getElementById('prac-print-opt-compact');
  const isCompact = compactEl ? compactEl.checked : true;

  const wrongs = getPracWrongs();
  const reviewTags = getPracReviewTags();

  let qIdList = [];
  let scopeTitle = '';

  if (scope === 'wrongs') {
    qIdList = [...wrongs];
    scopeTitle = '오답 집중 모음';
  } else if (scope === 'review') {
    qIdList = [...reviewTags];
    scopeTitle = '헷갈림 / 다시 볼 문제 모음';
  } else if (scope === 'combined') {
    const combined = [];
    const seen = new Set();
    [...wrongs, ...reviewTags].forEach(id => {
      if (!seen.has(id)) {
        seen.add(id);
        combined.push(id);
      }
    });
    qIdList = combined;
    scopeTitle = '오답 & 헷갈림 총괄 요약 모음';
  } else if (scope === 'top20') {
    const sorted = [...window.PRACTICAL_EXAM_DB].sort((a, b) => {
      const fa = a.frequency || 1;
      const fb = b.frequency || 1;
      return fb - fa || (a.rawId || 0) - (b.rawId || 0);
    });
    qIdList = sorted.slice(0, 20).map(q => q.id);
    scopeTitle = '실기 기출 빈출 요약 20선';
  }

  const selCountEl = document.getElementById('prac-print-selected-count');
  if (selCountEl) selCountEl.textContent = String(qIdList.length);

  // 예상 페이지 수: 신뢰할 수 없는 고정 나눗셈 대신 인쇄 미리보기 안내 문구 적용
  const metaSummary = document.getElementById('prac-print-meta-summary');
  if (metaSummary) {
    metaSummary.innerHTML = '선택된 문항: <span id="prac-print-selected-count" class="prac-num">' + qIdList.length + '</span>문항 <span style="font-size:11px; color:var(--prac-text-muted); font-weight:normal;">(실제 페이지 수는 인쇄 미리보기에서 확인)</span>';
  }

  if (qIdList.length === 0) {
    paper.innerHTML = `
      <div style="text-align:center; padding:80px 20px; color:#64748b;">
        <i class="fa-solid fa-file-circle-xmark" style="font-size:44px; color:#94a3b8; margin-bottom:16px;"></i>
        <h4 style="font-size:17px; font-weight:700; color:#1e293b; margin-bottom:8px;">인쇄할 문항이 없습니다</h4>
        <p style="font-size:13px; color:#64748b; line-height:1.6;">
          선택한 범위에 해당하는 문제가 없습니다.<br>
          문제를 풀고 오답이 발생하거나 [헷갈림]으로 등록하면 인쇄 요약본이 생성됩니다.
        </p>
      </div>
    `;
    return;
  }

  const todayStr = new Date().toLocaleDateString('ko-KR', { year: 'numeric', month: 'long', day: 'numeric' });

  let out = '';
  out += '<div style="border-bottom:2px solid #203B5B; padding-bottom:12px; margin-bottom:16px; display:flex; justify-content:space-between; align-items:flex-end;">';
  out += '  <div>';
  out += '    <h3 style="font-size:18px; font-weight:800; color:#0F172A; margin:0 0 4px 0;">토목기사 실기 필답형 · ' + scopeTitle + '</h3>';
  out += '    <p style="font-size:12px; color:#64748B; margin:0;">Civil Navigator 학습 요약 · 총 ' + qIdList.length + '문항 수록</p>';
  out += '  </div>';
  out += '  <div style="text-align:right; font-size:11.5px; color:#64748B;">';
  out += '    <span>출력일: ' + todayStr + '</span>';
  out += '  </div>';
  out += '</div>';

  // 1열 / 2열 레이아웃: 화면에서는 유연하게 반응하고 실제 인쇄 시 사용자 설정 엄격 적용
  out += '<div class="prac-print-container ' + (isCompact ? 'prac-print-grid-2col' : 'prac-print-grid-1col') + '">';
  qIdList.forEach((qId, idx) => {
    const q = QUESTION_MAP[qId];
    if (!q) return;

    const num = idx + 1;
    const roundDisp = (q.rounds && q.rounds.length > 0) ? q.rounds.join(',') : (q.isPdfCore ? '핵심족보' : '자체');

    out += '<div class="prac-print-card" style="border:1px solid #CBD5E1; border-radius:8px; padding:10px 12px; background:#ffffff; page-break-inside:avoid; break-inside:avoid; font-size:12.5px;">';
    out += '  <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:6px; font-size:11px; color:#64748B;">';
    out += '    <strong style="color:#203B5B; font-size:12px;">문항 ' + num + '</strong>';
    out += '    <span>' + escapeHtml(q.subject) + ' · ' + roundDisp + '</span>';
    out += '  </div>';
    out += '  <p style="font-weight:700; color:#0F172A; margin:0 0 8px 0; line-height:1.5; white-space:pre-line;">' + escapeHtml(q.question) + '</p>';

    if (showAnswers) {
      // [복원] 핵심 암기 키워드(cheatSheetSummary)가 있는 경우 출력
      if (q.cheatSheetSummary) {
        out += '  <div style="font-size:11px; background:#FEFCE8; border:1px solid #FEF08A; padding:5px 8px; border-radius:4px; color:#854D0E; margin-bottom:6px; line-height:1.4;">';
        out += '    <i class="fa-solid fa-key" style="margin-right:3px;"></i><span style="text-decoration:underline; text-decoration-color:#EAB308;">핵심 암기 키워드</span>: <strong>' + escapeHtml(q.cheatSheetSummary) + '</strong>';
        out += '  </div>';
      }
      out += '  <div style="background:#F8FAFC; border-left:3px solid #203B5B; padding:6px 10px; margin-top:6px; font-size:12px;">';
      out += '    <strong style="color:#203B5B; font-size:11px; display:block; margin-bottom:2px;">[모범답안]</strong>';
      out += '    <div style="color:#1E293B; white-space:pre-line; line-height:1.5;">' + escapeHtml(q.modelAnswer || q.answer) + '</div>';
      out += '  </div>';
    } else {
      out += '  <div style="margin-top:8px; border-top:1px dashed #CBD5E1; padding-top:6px;">';
      out += '    <div style="font-size:10px; color:#94A3B8; margin-bottom:4px;">[자가 테스트 손글씨 작성란]</div>';
      out += '    <div style="border-bottom:1px solid #E2E8F0; height:18px; margin-bottom:2px;"></div>';
      out += '    <div style="border-bottom:1px solid #E2E8F0; height:18px; margin-bottom:2px;"></div>';
      out += '    <div style="border-bottom:1px solid #E2E8F0; height:18px;"></div>';
      out += '  </div>';
    }
    out += '</div>';
  });
  out += '</div>';

  paper.innerHTML = out;
}

  function printPracticalNotes() {
    document.body.classList.add('prac-notes-print-mode');
    window.print();
    setTimeout(() => {
      document.body.classList.remove('prac-notes-print-mode');
    }, 1500);
  }

  window.addEventListener('afterprint', () => {
    document.body.classList.remove('prac-notes-print-mode');
    document.body.classList.remove('consultation-print-mode');
  });

  // Export functions to window
  window.openPracticalPrintModal = openPracticalPrintModal;
  window.closePracticalPrintModal = closePracticalPrintModal;
  window.updatePracticalPrintPreview = updatePracticalPrintPreview;
  window.printPracticalNotes = printPracticalNotes;
  window.startPracticalMode = startPracticalMode;
  window.filterPracticalType = filterPracticalType;
  window.filterPracticalFrequency = filterPracticalFrequency;
  window.filterPracticalRound = filterPracticalRound;
  window.handlePracticalSearch = handlePracticalSearch;
  window.jumpToPracticalQuestion = jumpToPracticalQuestion;
  window.getActivePracticalQuestionList = function() { return [...activeQuestionList]; };
  window.getCurrentPracticalMode = function() { return currentMode; };
  window.getCurrentPracticalRound = function() { return currentRoundFilter; };
  window.getCurrentPracticalFilterType = function() { return currentFilterType; };
  window.getCurrentPracticalSearchQuery = function() { return currentSearchQuery; };
  window.prevPracticalQuestion = prevPracticalQuestion;
  window.nextPracticalQuestion = nextPracticalQuestion;
  window.submitPracticalAnswer = submitPracticalAnswer;
  window.toggleUserPracticalOverride = toggleUserPracticalOverride;

  // 서술·정의형 자가 판정
  window.setPracticalSelfVerdict = function(qId, ok) {
    const progress = getPracProgress();
    const wrongs = getPracWrongs();
    const rec = progress[qId];
    if (!rec) return;
    rec.isCorrect = !!ok;
    rec.selfPending = false;
    rec.userOverride = true;
    rec.evaluatedBy = ok ? 'self_correct' : 'self_wrong';
    const wIdx = wrongs.indexOf(qId);
    if (ok && wIdx >= 0) { wrongs.splice(wIdx, 1); savePracWrongs(wrongs); }
    if (!ok && wIdx < 0) { wrongs.push(qId); savePracWrongs(wrongs); }
    savePracProgress(progress);
    if (typeof window.showQuickToast === 'function') {
      window.showQuickToast(ok ? '정답으로 기록했습니다.' : '오답노트에 담았습니다. 내일 다시 풀어보세요.');
    }
    renderCurrentPracticalQuestion();
    renderPracticalMatrix();
    updatePracticalStatsUI();
  };
  window.resetCurrentPracticalQuestion = resetCurrentPracticalQuestion;
  window.resetPracticalProgress = resetPracticalProgress;
  window.initPracticalExamView = initPracticalExamView;
  window.togglePracticalMatrixPanel = togglePracticalMatrixPanel;
  window.togglePracticalFilterPanel = togglePracticalFilterPanel;
  window.openRoundSelectorDialog = openRoundSelectorDialog;
  window.setPracFontSize = setPracFontSize;
  window.gradeDescAnswer = gradeDescAnswer;
  window.refreshPracticalUI = function() { try { renderCurrentPracticalQuestion(); renderPracticalMatrix(); updatePracticalStatsUI(); updateFilterUIControls(); } catch (e) {} };
  window.getCurrentPracticalQuestionId = function() { const it = activeQuestionList[currentActiveIndex]; return (it && typeof it === 'object') ? it.id : it; };
  window.resumePracticalSession = resumePracticalSession;
  window.savePracticalSession = savePracticalSession;

  // Auto-init on DOM ready
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', function() {
      if (window.location.hash.startsWith('#/learn/practical')) {
        window.initPracticalExamView();
      }
    });
  } else {
    if (window.location.hash.startsWith('#/learn/practical')) {
      window.initPracticalExamView();
    }
  }

})();

  // [v11.0 RESUME HELPER]
  window.resumePracticalExam = function() {
    window.location.hash = '#/learn/practical';
    if (typeof window.resumePracticalSession === 'function') {
      window.resumePracticalSession(false);
    }
  };

  // Safe stub for pruned calculator
  window.calculateDisposableIncome = function() {};
