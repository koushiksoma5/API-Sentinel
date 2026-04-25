from celery import Celery
from app.config import settings
from app.services.watchtower import watchtower_engine
from app.services.ml_engine import ml_engine_svc
from app.services.shieldcore import shieldcore_engine
from app.services.events import event_bus
from app.utils.logger import sync_save_threat_event

# Initialize Celery
celery_app = Celery(
    "api_abuse_worker",
    broker=f"redis://{settings.REDIS_HOST}:{settings.REDIS_PORT}/{settings.REDIS_DB}",
    backend=f"redis://{settings.REDIS_HOST}:{settings.REDIS_PORT}/{settings.REDIS_DB}"
)

# Settings for reliability
celery_app.conf.update(
    task_serializer='json',
    accept_content=['json'],
    result_serializer='json',
    timezone='UTC',
    enable_utc=True,
)


@celery_app.task(name="analyze_traffic_task")
def analyze_traffic_task(log_data: dict):
    """
    Background task to analyze traffic asynchronously.
    Runs both the Rule-based Watchtower and the ML engine.
    If an anomaly or abuse is detected, triggers ShieldCore and publishes events.
    """
    token = log_data.get("token")
    ip_address = log_data.get("ip_address")
    endpoint = log_data.get("endpoint")
    
    # 1. Rule-based Detection
    rule_result = watchtower_engine.analyze_request(token, ip_address, endpoint)
    
    # 2. ML-based Detection
    identifier = f"token:{token}" if token != "anonymous" else f"ip:{ip_address}"
    req_freq = watchtower_engine.redis.zcard(f"wt:rate:{identifier}") or 1
    unique_ips = watchtower_engine.redis.zcard(f"wt:ips:{identifier}") or 1
    unique_endpoints = watchtower_engine.redis.zcard(f"wt:endpoints:{identifier}") or 1
    
    ml_features = {
        "req_freq": req_freq,
        "unique_ips": unique_ips,
        "resp_time": log_data.get("response_time", 100),
        "endpoint_div": unique_endpoints
    }
    
    ml_result = ml_engine_svc.predict_anomaly(ml_features)
    
    # 3. Aggregate results — prioritize higher severity
    final_result = None
    if rule_result["flagged"] and ml_result["flagged"]:
        severity_rank = {"none": 0, "low": 1, "medium": 2, "high": 3}
        if severity_rank[rule_result["severity"]] >= severity_rank[ml_result["severity"]]:
            final_result = rule_result
        else:
            final_result = ml_result
    elif rule_result["flagged"]:
        final_result = rule_result
    elif ml_result["flagged"]:
        final_result = ml_result
        
    if final_result:
        # 4. Execute defense (block/throttle)
        action = shieldcore_engine.execute_defense(token, final_result)
        
        # 5. Determine action taken
        severity = final_result.get("severity", "none")
        if severity == "high":
            action_taken = "BLOCKED"
            event_type = "TOKEN_BLOCKED"
        elif severity == "medium":
            action_taken = "THROTTLED"
            event_type = "TOKEN_THROTTLED"
        else:
            action_taken = "LOGGED"
            event_type = "THREAT_DETECTED"
        
        # 6. Persist threat event to PostgreSQL
        threat_data = {
            "token": token,
            "ip_address": ip_address,
            "rule": final_result.get("rule", "UNKNOWN"),
            "severity": severity,
            "reason": final_result.get("reason", ""),
            "action_taken": action_taken,
            "anomaly_score": ml_result.get("score") if ml_result.get("flagged") else None
        }
        sync_save_threat_event(threat_data)
        
        # 7. Publish real-time event via Redis Pub/Sub
        event_bus.publish_event(event_type, {
            "token": token,
            "ip_address": ip_address,
            "rule": final_result.get("rule", "UNKNOWN"),
            "severity": severity,
            "reason": final_result.get("reason", ""),
            "action_taken": action_taken,
            "endpoint": endpoint,
        })
        
    return final_result or {"flagged": False}
