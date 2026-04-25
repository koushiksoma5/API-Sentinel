import os
import pickle
import numpy as np
import pandas as pd
from sklearn.ensemble import IsolationForest

MODEL_DIR = os.path.join(os.path.dirname(os.path.dirname(__file__)), "utils")
MODEL_PATH = os.path.join(MODEL_DIR, "iforest_model.pkl")

class MLEngine:
    def __init__(self):
        self.model = None
        self._load_or_train_model()

    def _generate_synthetic_data(self) -> pd.DataFrame:
        """Generates synthetic normal traffic for training"""
        np.random.seed(42)
        n_samples = 1000
        
        # Normal traffic features:
        # 1. request frequency (per minute): low to medium (1 - 20)
        # 2. unique IP count (per minute): mostly 1, rarely 2-3
        # 3. response time (ms): normal distribution around 50ms - 200ms
        # 4. endpoint diversity (per minute): low (1 - 5)
        
        req_freq = np.random.normal(loc=10, scale=3, size=n_samples)
        unique_ips = np.random.choice([1, 2], size=n_samples, p=[0.95, 0.05])
        resp_time = np.random.normal(loc=100, scale=20, size=n_samples)
        endpoint_div = np.random.choice([1, 2, 3, 4], size=n_samples, p=[0.6, 0.2, 0.1, 0.1])
        
        data = np.column_stack([req_freq, unique_ips, resp_time, endpoint_div])
        
        # Ensure non-negative bounds
        data = np.clip(data, a_min=[1, 1, 10, 1], a_max=None)
        
        return pd.DataFrame(data, columns=["req_freq", "unique_ips", "resp_time", "endpoint_div"])

    def _train_model(self):
        """Train Isolation Forest on synthetic normal traffic and save it"""
        print("Training Isolation Forest Anomaly Detection Model...")
        df_normal = self._generate_synthetic_data()
        
        # Assuming 5% contamination (anomalies)
        clf = IsolationForest(n_estimators=100, contamination=0.05, random_state=42)
        clf.fit(df_normal)
        
        os.makedirs(MODEL_DIR, exist_ok=True)
        with open(MODEL_PATH, "wb") as f:
            pickle.dump(clf, f)
            
        self.model = clf
        print("Model trained and saved.")

    def _load_or_train_model(self):
        """Load model from disk or train if it doesn't exist"""
        if os.path.exists(MODEL_PATH):
            try:
                with open(MODEL_PATH, "rb") as f:
                    self.model = pickle.load(f)
            except Exception as e:
                print(f"Error loading model: {e}. Retraining...")
                self._train_model()
        else:
            self._train_model()

    def predict_anomaly(self, features: dict) -> dict:
        """
        Predicts if a given feature set is anomalous.
        features dict must contain:
        - req_freq: int
        - unique_ips: int
        - resp_time: float
        - endpoint_div: int
        """
        if not self.model:
            return {"flagged": False, "reason": "Model not loaded", "severity": "none"}
            
        feature_array = np.array([[
            features.get("req_freq", 1),
            features.get("unique_ips", 1),
            features.get("resp_time", 100),
            features.get("endpoint_div", 1)
        ]])
        
        # Predict returns 1 for normal, -1 for anomaly
        prediction = self.model.predict(feature_array)[0]
        # Anomaly score: negative means anomaly, lower is more anomalous
        score = self.model.decision_function(feature_array)[0]
        
        if prediction == -1:
            return {
                "flagged": True,
                "reason": f"ML Anomaly Detected. Score: {score:.3f}",
                "severity": "medium",
                "rule": "ML_ANOMALY"
            }
            
        return {
            "flagged": False,
            "reason": f"Traffic pattern normal. Score: {score:.3f}",
            "severity": "none",
            "rule": "NONE"
        }

ml_engine_svc = MLEngine()
