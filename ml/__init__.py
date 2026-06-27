"""Stream A — cross-center matching engine (pre-trained + calibrated, never trained).

Public surface used by Stream B (backend):
    from ml.match import match            # GET /match/{case_id}
    from ml.geocode import geocode        # last_seen / center name -> {zone, lat, lng}
    from ml.index import nearest_center   # haversine nearest center (community add-on)
"""
