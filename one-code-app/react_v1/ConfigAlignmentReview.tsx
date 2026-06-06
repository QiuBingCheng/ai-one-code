import React, { useState, useEffect, useRef } from 'react';
import hljs from 'highlight.js';
import 'highlight.js/styles/github-dark.min.css';
import './ConfigAlignmentReview.css'; // 💡 引入下方的專屬隔離樣式

// ==========================================
// 1. TypeScript 型別定義 (Interfaces)
// ==========================================
interface BasicInfo {
    FAB: string;
    ORDER_ID: string;
    ORDER_NAME: string;
    ADMIN: string;
    USER: string;
    CATEGORY: string;
}

type ChangeStatus = '一致' | '多抓' | '少抓';

interface CsvRow {
    EQP_ID: string;
    UNIT: string;
    EVENT_STATE: string;
    EVENT_NAME: string;
    START_TIME: string;
    END_TIME: string;
    CHANGE_STATUS: ChangeStatus;
}

interface MockData {
    basicInfo: BasicInfo;
    originalJson: Record<string, any>;
    optimizedJson: Record<string, any>;
    csvAnalysis: CsvRow[];
}

interface JsonCodeBlockProps {
    code: Record<string, any>;
}

// ==========================================
// 2. 獨立的高亮程式碼區塊元件 (防止重複渲染)
// ==========================================
const JsonCodeBlock: React.FC<JsonCodeBlockProps> = ({ code }) => {
    const codeRef = useRef<HTMLElement>(null);

    useEffect(() => {
        if (codeRef.current) {
            codeRef.current.textContent = JSON.stringify(code, null, 2);
            if (codeRef.current.dataset) {
                delete codeRef.current.dataset.highlighted;
            }
            hljs.highlightElement(codeRef.current);
        }
    }, [code]);

    return <code ref={codeRef} className="language-json"></code>;
};

// ==========================================
// 3. 主元件實作
// ==========================================
export default function ConfigAlignmentReview() {
    // 狀態管理
    const [isApplied, setIsApplied] = useState<boolean>(false);
    const [isModalOpen, setIsModalOpen] = useState<boolean>(false);

    // 完整的專案測試數據
    const mockData: MockData = {
        basicInfo: {
            FAB: "FAB12_P6",
            ORDER_ID: "ORD-20260606-0089",
            ORDER_NAME: "Inline_Defect_FineTune_v2",
            ADMIN: "Alex Chen (Senior DevOps)",
            USER: "Kevin Wang (Automation Engineer)",
            CATEGORY: "Defect Detection Optimization"
        },
        originalJson: {
            "config_version": "1.0.0",
            "target_device_group": "EQP_ARRAY_A",
            "detection_parameters": {
                "scan_interval_seconds": 60,
                "voltage_threshold_mv": 500,
                "enable_deep_inspection": false,
                "ignore_minor_fluctuations": true
            }
        },
        optimizedJson: {
            "config_version": "1.1.0-optimized",
            "target_device_group": "EQP_ARRAY_A",
            "detection_parameters": {
                "scan_interval_seconds": 30,
                "voltage_threshold_mv": 350,
                "enable_deep_inspection": true,
                "ignore_minor_fluctuations": false
            },
            "optimization_flags": {
                "reason": "Lowered threshold to capture transient voltage drops under 400mv."
            }
        },
        csvAnalysis: [
            { EQP_ID: "A00001", UNIT: "A1", EVENT_STATE: "STANDBY", EVENT_NAME: "L2L", START_TIME: "2026-06-06 08:00:12", END_TIME: "2026-06-06 08:15:45", CHANGE_STATUS: "一致" },
            { EQP_ID: "A00002", UNIT: "B1", EVENT_STATE: "STANDBY", EVENT_NAME: "L2L", START_TIME: "2026-06-06 09:12:00", END_TIME: "2026-06-06 09:30:22", CHANGE_STATUS: "多抓" },
            { EQP_ID: "A00003", UNIT: "A2", EVENT_STATE: "STANDBY", EVENT_NAME: "L2L", START_TIME: "2026-06-06 10:05:54", END_TIME: "2026-06-06 10:11:02", CHANGE_STATUS: "一致" },
            { EQP_ID: "A00004", UNIT: "B2", EVENT_STATE: "STANDBY", EVENT_NAME: "L2L", START_TIME: "2026-06-06 11:45:30", END_TIME: "2026-06-06 12:00:00", CHANGE_STATUS: "少抓" },
            { EQP_ID: "A00005", UNIT: "C1", EVENT_STATE: "STANDBY", EVENT_NAME: "L2L", START_TIME: "2026-06-06 13:22:11", END_TIME: "2026-06-06 13:55:40", CHANGE_STATUS: "多抓" },
            { EQP_ID: "A00006", UNIT: "C2", EVENT_STATE: "STANDBY", EVENT_NAME: "L2L", START_TIME: "2026-06-06 14:10:00", END_TIME: "2026-06-06 14:15:30", CHANGE_STATUS: "一致" }
        ]
    };

    // 數據統計計算
    const total = mockData.csvAnalysis.length;
    const consistent = mockData.csvAnalysis.filter(row => row.CHANGE_STATUS === '一致').length;
    const more = mockData.csvAnalysis.filter(row => row.CHANGE_STATUS === '多抓').length;
    const less = mockData.csvAnalysis.filter(row => row.CHANGE_STATUS === '少抓').length;

    const pctConsistent = total === 0 ? "0.0" : ((consistent / total) * 100).toFixed(1);
    const pctMore = total === 0 ? "0.0" : ((more / total) * 100).toFixed(1);
    const pctLess = total === 0 ? "0.0" : ((less / total) * 100).toFixed(1);

    // 彈窗開啟時鎖定背景滾動
    useEffect(() => {
        document.body.style.overflow = isModalOpen ? 'hidden' : '';
        return () => { document.body.style.overflow = ''; };
    }, [isModalOpen]);

    // 按鈕事件處理
    const handleApprove = (): void => {
        if (window.confirm('確定同意轉換並套用此 One Code 設定嗎？')) {
            setIsApplied(true);
            alert('✅ 設定檔更新成功！');
        }
    };

    const handleReject = (): void => {
        alert('❌ 已將此優化修訂案退回給系統管理員。');
    };

    return (
        /* 💡 外部包覆隔離網：cfg-review-container */
        <div className="cfg-review-container">
            
            {/* 頂部功能導覽列 */}
            <header className="cfg-header">
                <div className="cfg-header-title">
                    <div className="cfg-title-bar"></div>
                    <h1>
                        設定檔調整確認 
                        <span className="cfg-sub-title">Config Alignment Review</span>
                    </h1>
                </div>

                <div className="cfg-right-actions">
                    <div className="cfg-status-indicator">
                        {isApplied ? (
                            <span className="cfg-badge-status cfg-status-success">
                                <span className="cfg-dot cfg-dot-active"></span>
                                目前狀態：已套用最新設定
                            </span>
                        ) : (
                            <span className="cfg-badge-status cfg-status-offline">
                                <span className="cfg-dot"></span>
                                Currently Offline (尚未套用)
                            </span>
                        )}
                    </div>

                    <div className="cfg-btn-group">
                        <button onClick={handleReject} className="cfg-btn cfg-btn-secondary">
                            退回討論
                        </button>
                        <button 
                            onClick={handleApprove}
                            disabled={isApplied}
                            className={`cfg-btn cfg-btn-primary ${isApplied ? 'cfg-btn-disabled' : ''}`}
                        >
                            {isApplied ? "✓ 已套用 (目前使用中)" : "同意並更新"}
                        </button>
                    </div>
                </div>
            </header>

            {/* 主要內容排版區 */}
            <main className="cfg-main">
                
                {/* 警示橫幅 */}
                {!isApplied && (
                    <div className="cfg-alert-banner">
                        <span className="cfg-alert-icon">⚠️</span>
                        <p className="cfg-alert-text">
                            提示：系統已根據您的原始設定檔進行 One Code 轉換，下方展示了新舊對比及測試結果差異，請確認無誤後點擊上方按鈕更新。
                        </p>
                    </div>
                )}

                {/* 卡片：ORDER 基本資訊 */}
                <section className="cfg-card">
                    <div className="cfg-card-header">
                        <span className="cfg-icon">📋</span>
                        <h2>ORDER 基本資訊 (Basic Information)</h2>
                    </div>
                    <div className="cfg-grid-3">
                        {Object.entries(mockData.basicInfo).map(([key, value]) => (
                            <div key={key} className="cfg-info-item">
                                <span className="cfg-info-label">{key}</span>
                                <span className="cfg-info-value">{value || 'N/A'}</span>
                            </div>
                        ))}
                    </div>
                </section>

                {/* 卡片：JSON 設定檔比對 */}
                <section className="cfg-card">
                    <div className="cfg-card-header-split">
                        <div className="cfg-card-header-left">
                            <span className="cfg-icon">💻</span>
                            <h2>JSON 設定檔對比 (JSON Configuration Comparison)</h2>
                        </div>
                        <button onClick={() => setIsModalOpen(true)} className="cfg-btn-sm">
                            🔍 全螢幕比對
                        </button>
                    </div>

                    <div className="cfg-grid-2">
                        <div className="cfg-code-box">
                            <div className="cfg-code-title title-gray">
                                <span>原始設定檔 (Original JSON)</span>
                                <span className="cfg-tag-role">User</span>
                            </div>
                            <pre className="cfg-pre-block">
                                <JsonCodeBlock code={mockData.originalJson} />
                            </pre>
                        </div>
                        
                        <div className="cfg-code-box">
                            <div className="cfg-code-title title-blue">
                                <span>One Code 設定檔 (Optimized JSON)</span>
                                <span className="cfg-tag-role role-admin">Admin Recommended</span>
                            </div>
                            <pre className="cfg-pre-block">
                                <JsonCodeBlock code={mockData.optimizedJson} />
                            </pre>
                        </div>
                    </div>
                </section>

                {/* 卡片：數據指標與表格 */}
                <section className="cfg-card">
                    <div className="cfg-card-header">
                        <span className="cfg-icon">📊</span>
                        <h2>測試結果比較 (Test Result Comparison)</h2>
                    </div>

                    {/* 三色數據看板 */}
                    <div className="cfg-grid-3" style={{ marginBottom: '1.25rem' }}>
                        <div className="cfg-stat-box stat-green">
                            <div>
                                <p className="cfg-stat-label">數據一致</p>
                                <p className="cfg-stat-num">{consistent} <span>筆</span></p>
                            </div>
                            <span className="cfg-stat-pct pct-green">{pctConsistent}%</span>
                        </div>

                        <div className="cfg-stat-box stat-gray">
                            <div>
                                <p className="cfg-stat-label">多抓</p>
                                <p className="cfg-stat-num">{more} <span>筆</span></p>
                            </div>
                            <span className="cfg-stat-pct pct-gray">{pctMore}%</span>
                        </div>

                        <div className="cfg-stat-box stat-red">
                            <div>
                                <p className="cfg-stat-label">少抓</p>
                                <p className="cfg-stat-num">{less} <span>筆</span></p>
                            </div>
                            <span className="cfg-stat-pct pct-red">{pctLess}%</span>
                        </div>
                    </div>

                    {/* 資料表格 */}
                    <div className="cfg-table-wrapper">
                        <table className="cfg-table">
                            <thead>
                                <tr>
                                    <th>EQP_ID</th>
                                    <th>UNIT</th>
                                    <th>EVENT_STATE</th>
                                    <th>EVENT_NAME</th>
                                    <th>START_TIME</th>
                                    <th>END_TIME</th>
                                    <th style={{ textAlign: 'center', width: '120px' }}>CHANGE_STATUS</th>
                                </tr>
                            </thead>
                            <tbody>
                                {total === 0 ? (
                                    <tr>
                                        <td colSpan={7} className="cfg-table-empty">目前無分析比對數據。</td>
                                    </tr>
                                ) : (
                                    mockData.csvAnalysis.map((row, idx) => {
                                        let badgeClass = 'badge-success';
                                        if (row.CHANGE_STATUS === '多抓') badgeClass = 'badge-warn';
                                        if (row.CHANGE_STATUS === '少抓') badgeClass = 'badge-danger';

                                        return (
                                            <tr key={idx}>
                                                <td className="cfg-td-mono">{row.EQP_ID}</td>
                                                <td>{row.UNIT}</td>
                                                <td>{row.EVENT_STATE}</td>
                                                <td>{row.EVENT_NAME}</td>
                                                <td className="cfg-td-time">{row.START_TIME}</td>
                                                <td className="cfg-td-time">{row.END_TIME}</td>
                                                <td style={{ textAlign: 'center' }}>
                                                    <span className={`cfg-table-badge ${badgeClass}`}>
                                                        {row.CHANGE_STATUS}
                                                    </span>
                                                </td>
                                            </tr>
                                        );
                                    })
                                )}
                            </tbody>
                        </table>
                    </div>
                </section>
            </main>

            {/* 全螢幕大彈窗 (Modal Sandbox) */}
            {isModalOpen && (
                <div className="cfg-modal-overlay">
                    <div className="cfg-modal-window">
                        <div className="cfg-modal-header">
                            <h3>進階設定檔對比 (全螢幕模式)</h3>
                            <button onClick={() => setIsModalOpen(false)} className="cfg-modal-close">
                                &times;
                            </button>
                        </div>
                        <div className="cfg-modal-content">
                            <div className="cfg-code-box h-full">
                                <span className="cfg-modal-pane-label">原始設定檔 (Original)</span>
                                <pre className="cfg-pre-block h-full">
                                    <JsonCodeBlock code={mockData.originalJson} />
                                </pre>
                            </div>
                            <div className="cfg-code-box h-full">
                                <span className="cfg-modal-pane-label text-blue">優化後設定檔 (Optimized)</span>
                                <pre className="cfg-pre-block h-full">
                                    <JsonCodeBlock code={mockData.optimizedJson} />
                                </pre>
                            </div>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}