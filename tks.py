import gc
import os
import time
import psutil
import pandas as pd
import numpy as np
from multiprocessing import Pool

# %%
NUM_WORKERS = 8
EXECUTE_BATCH_SIZE = 24
MAX_TOTAL_SYSTEM_GB = 12
GB_FACTOR = 1024 ** 3
# %%


def get_ept_results(eqp_list: list) -> dict:
    """
    【回應第一個問題】：產生真實 DataFrame 結構的假資料
    模擬每台 EQP 讀取到的 100,000 筆欄位數據
    """
    ept_data = {}
    for eqp in eqp_list:
        # 建立模擬大表 (約幾 MB 的假資料)
        df = pd.DataFrame({
            'timestamp': pd.date_range(start='2026-01-01', periods=100000, freq='s'),
            'sensor_val_1': np.random.randn(100000),
            'sensor_val_2': np.random.randn(100000),
            'status': np.random.choice(['OK', 'WARN', 'ERROR'], size=100000)
        })
        ept_data[eqp] = df
    return ept_data


def should_trigger_batch(
    waiting_batch: list,
    eqp_size_map: dict
) -> tuple[float, float, float]:

    # Check Memory
    parent_memory_gb = get_memory()
    max_task_memory_gb = 0.0

    for rule, _ in waiting_batch:

        eqp_id = rule["eqp_id"]

        task_memory_gb = eqp_size_map.get(
            eqp_id,
            0.0
        )
        max_task_memory_gb = max(
            max_task_memory_gb,
            task_memory_gb
        )

    estimated_worker_memory_gb = (max_task_memory_gb * NUM_WORKERS)

    estimated_total_memory_gb = (
        parent_memory_gb
        + estimated_worker_memory_gb
    )

    print(
        f"[MEMORY_CHECK] MAIN_MEMORY={parent_memory_gb:.2f}, ESTIMATED_TOTAL_MEMORY={estimated_total_memory_gb:.2f}, MEMORY_LIMIT={MAX_TOTAL_SYSTEM_GB:.2f}")
    print(
        f"[BATCH_SIZE_CHECK] BATCH_SIZE={len(waiting_batch)}, BATCH_LIMIT={EXECUTE_BATCH_SIZE}")

    return estimated_total_memory_gb >= MAX_TOTAL_SYSTEM_GB or len(waiting_batch) >= EXECUTE_BATCH_SIZE


def cal_raw_data(param):
    """
    Worker 第一階段。

    param:
        (rule, DataFrame)
    """

    rule, df = param

    # 實際讀取 DataFrame，
    # 模擬 Worker 使用 EPT data。
    row_count = len(df)

    sensor_mean = (
        df["sensor_val_1"].mean()
    )

    return {
        "order_id": rule["order_id"],
        "eqp_id": rule["eqp_id"],
        "row_count": row_count,
        "sensor_mean": sensor_mean,
    }


def heavy_task(raw_data_list):
    """

    模擬耗時 / 高記憶體運算。

    目的：
    1. 產生明顯的 CPU work
    2. 產生暫時性的大型 memory allocation
    3. 觀察 heavy task 執行期間 Parent RSS 是否上升
    """

    print(
        f"[PID={os.getpid()}] "
        f"Heavy task start | "
        f"RSS={get_memory():.2f} GB"
    )

    # ---------------------------------------------------------
    # 模擬高記憶體運算
    # ---------------------------------------------------------
    #
    # 每個 raw_data 建立一個大型 NumPy array。
    #
    # 這裡設定成約 50 MB / task。
    #
    # 50 MB × 24 tasks
    # ≈ 1.2 GB
    #
    # 可以依照測試環境調整。
    #
    MEMORY_PER_TASK_MB = 50

    heavy_buffers = []

    for data in raw_data_list:

        # float64 = 8 bytes
        element_count = (
            MEMORY_PER_TASK_MB
            * 1024
            * 1024
            // 8
        )

        # 建立真正佔用記憶體的 array
        buffer = np.ones(
            element_count,
            dtype=np.float64
        )

        # 做一些實際計算，避免單純 allocation
        buffer *= 1.2345
        buffer += np.mean(buffer)

        heavy_buffers.append(buffer)

    print(
        f"[PID={os.getpid()}] "
        f"Heavy task allocated "
        f"{len(heavy_buffers) * MEMORY_PER_TASK_MB} MB | "
        f"RSS={get_memory():.2f} GB"
    )

    # ---------------------------------------------------------
    # 模擬耗時
    # ---------------------------------------------------------

    time.sleep(2)

    # ---------------------------------------------------------
    # 模擬產生結果
    # ---------------------------------------------------------

    results = []

    for data in raw_data_list:
        results.append({
            "order_id": data["order_id"],
            "eqp_id": data["eqp_id"],
            "row_count": data["row_count"],
            "sensor_mean": data["sensor_mean"],
            "status": "heavy_done",
        })

    print(
        f"[PID={os.getpid()}] "
        f"Heavy task before release | "
        f"RSS={get_memory():.2f} GB"
    )

    # ---------------------------------------------------------
    # 釋放大型 temporary memory
    # ---------------------------------------------------------

    del heavy_buffers

    gc.collect()

    print(
        f"[PID={os.getpid()}] "
        f"Heavy task finished | "
        f"RSS={get_memory():.2f} GB"
    )

    return results


def get_memory():
    current_process = psutil.Process(os.getpid())
    mem_info = current_process.memory_info()
    return mem_info.rss/GB_FACTOR


class Launcher:
    def __init__(self):
        pass

    def perform_batch(self, batch):
        # 1. 建立 Pool

        with Pool(NUM_WORKERS) as pool:
            async_results = [pool.apply_async(
                cal_raw_data, args=(param,)) for param in batch]
            raw_data = [r.get() for r in async_results]

        # 2. 執行 Heavy Task
        results = heavy_task(raw_data)

        del raw_data
        del results

    def run(self):
        all_rules = pd.DataFrame([
            {'order_id': 'ORD-001', 'eqp_id': 'EQP-001'},
            {'order_id': 'ORD-001', 'eqp_id': 'EQP-071'},
            {'order_id': 'ORD-001', 'eqp_id': 'EQP-087'},
            {'order_id': 'ORD-001', 'eqp_id': 'EQP-083'},
            {'order_id': 'ORD-002', 'eqp_id': 'EQP-100'},
            {'order_id': 'ORD-002', 'eqp_id': 'EQP-023'},
            {'order_id': 'ORD-002', 'eqp_id': 'EQP-045'},
            {'order_id': 'ORD-002', 'eqp_id': 'EQP-033'},
        ])

        tool_batch_info = [
            ['EQP-001', 'EQP-071', 'EQP-087', 'EQP-083'],
            ['EQP-100', 'EQP-023', 'EQP-045', 'EQP-033',
                'EQP-060', 'EQP-091', 'EQP-040', 'EQP-017']
        ]

        waiting_batch = []

        for batch in tool_batch_info:

            ept_results = get_ept_results(batch)

            # 每個 EQP 的記憶體大小 (Bytes)
            eqp_size_map = {
                eqp: df.memory_usage(deep=True).sum() / GB_FACTOR
                for eqp, df in ept_results.items()
            }

            for eqp in list(ept_results.keys()):

                # 取得該 eqp 對應的 rules
                rules = all_rules[all_rules["eqp_id"] == eqp]

                for _, rule in rules.iterrows():
                    waiting_batch.append((rule, ept_results[eqp]))

                # # Memory Check & Batch Size Check
                if should_trigger_batch(waiting_batch, eqp_size_map):

                    batch_eqps = {
                        rule["eqp_id"]
                        for rule, _ in waiting_batch
                    }

                    print(f"[MEMORY_PRE_BATCH] MAIN_MEMORY={get_memory():.2f}")

                    self.perform_batch(waiting_batch)
                    waiting_batch.clear()

                    for batch_eqp in batch_eqps:
                        del ept_results[batch_eqp]
                        del eqp_size_map[batch_eqp]
                        gc.collect()

                    print(
                        f"[MEMORY_POST_BATCH] MAIN_MEMORY={get_memory():.2f}")

            # 處理剩餘 tasks
            if waiting_batch:
                print(f"[MEMORY_PRE_BATCH] MAIN_MEMORY={get_memory():.2f}")
                self.perform_batch(waiting_batch)
                waiting_batch.clear()
                print(f"[MEMORY_POST_BATCH] MAIN_MEMORY={get_memory():.2f}")

            # 明確釋放本 batch 的 EPT DataFrame
            del ept_results
            del eqp_size_map


def main():
    launcher = Launcher()
    launcher.run()


if __name__ == "__main__":
    main()
