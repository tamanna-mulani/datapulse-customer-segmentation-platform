# segmentation_logic.py

import pandas as pd
import numpy as np
from sklearn.cluster import KMeans
from sklearn.preprocessing import StandardScaler
from sklearn.metrics import silhouette_score
import logging

# --- Configuration ---
CLUSTER_FEATURES = [
    'Age', 'Annual Income (in USD)', 'Total Annual Purchases (in USD)',
    'Spending Score (1-100)', 'Purchase Frequency (per month)',
    'Customer Loyalty Score'
]
PROFILING_NUMERIC_FEATURES = CLUSTER_FEATURES
PROFILING_CATEGORICAL_FEATURES = [
    'Gender', 'Region', 'Product Category Preference', 'Source', 'Customer Segment'
]

# --- Helper function for Python-based Persona Naming ---
# You MUST analyze your actual segment profiles and adjust these rules/thresholds!
def get_python_persona_name(profile_dict):
    """Assigns a persona name based on calculated profile averages."""
    if not profile_dict: return "Unknown Segment"

    # --- Define thresholds based on YOUR data analysis ---
    # Example Thresholds (ADJUST THESE AFTER VIEWING YOUR PROFILE TABLE!)
    income_high = 70000; income_mid = 40000
    spending_high = 70; spending_mid = 40
    freq_high = 5; freq_mid = 2
    loyalty_high = 7; loyalty_mid = 4 # <-- Define loyalty/freq thresholds
    purchase_high = 30000; purchase_mid = 10000

    # --- Get average values from the profile dictionary ---
    income = profile_dict.get('avg_annual_income', 0)
    spending = profile_dict.get('avg_spending_score', 0)
    freq = profile_dict.get('avg_purchase_frequency', 0)
    loyalty = profile_dict.get('avg_customer_loyalty_score', 0) # Ensure this key exists
    purchases = profile_dict.get('avg_total_annual_purchases', 0)

    # --- Rule-Based Naming (Customize rules and order) ---
    try: # Add try-except for safety during rule evaluation
        if income >= income_high and spending >= spending_high: return "High Value Champions"
        if loyalty >= loyalty_high and freq >= freq_high: return "Active Loyalists"
        # Use the defined thresholds correctly:
        if loyalty >= loyalty_high and freq < freq_mid : return "Committed Low-Frequency"
        if freq < freq_mid and spending < spending_mid : return "Low Engagement / At Risk" # Check loyalty too?
        if income < income_mid and spending >= spending_high: return "Aspirational Spenders"
        if income >= income_high and spending < spending_mid: return "Affluent but Cautious"
        if spending >= spendingMid and spending < spendingHigh and freq >= freqMid and loyalty >= loyaltyMid : return "Potential Loyalists"
        if spending >= spendingMid and spending < spendingHigh and freq >= freqMid : return "Core Customers" # Simplified Core rule
        if spending < spendingMid and freq >= freqHigh: return "Frequent Bargain Hunters"

    except Exception as e:
         logging.error(f"Error applying naming rule for profile {profile_dict.get('segment_label')}: {e}")
         # Fallback if rules fail
         return profile_dict.get('segment_label', "Segment (Error)")

    # Fallback generic name
    return profile_dict.get('segment_label', "General Segment")
# --- Main Segmentation Function ---
def perform_segmentation(df, k=5):
    """Performs K-Means, calculates metrics, profiles, and assigns personas."""
    logging.info(f"--- Starting segmentation for k={k} ---")
    results = {
        'scatter_data': [],
        'segment_profiles': [],
        'segment_distribution': {'labels': [], 'values': [], 'percentages': []}, # Added percentages
        'kpi_data': {'total_customers': 0, 'k_used': k, 'silhouette_score': None, 'largest_segment': None} # Added largest_segment placeholder
    }
    if df.empty: logging.warning("Input DataFrame empty."); return results

    # --- Feature Selection & Preprocessing ---
    available_features = [f for f in CLUSTER_FEATURES if f in df.columns]
    if len(available_features) < 2: logging.error(f"Not enough cluster features. Need >= 2."); return results
    logging.info(f"Using features for clustering: {available_features}")
    cluster_data = df[available_features].copy()
    cluster_data.replace([np.inf, -np.inf], np.nan, inplace=True)
    variance = cluster_data.var()
    cols_to_drop = variance[variance == 0].index
    if not cols_to_drop.empty:
        logging.warning(f"Dropping zero-variance columns: {cols_to_drop.tolist()}")
        cluster_data = cluster_data.drop(columns=cols_to_drop)
        available_features = cluster_data.columns.tolist()
        if len(available_features) < 2: logging.error("Not enough features after drop."); return results
    if cluster_data.isnull().values.any():
        logging.warning("NaNs found in cluster data, imputing with mean."); cluster_data.fillna(cluster_data.mean(), inplace=True)

    scaler = StandardScaler(); scaled_data = scaler.fit_transform(cluster_data)
    logging.info("Data scaled.")

    # --- K-Means Clustering ---
    if k < 2: logging.warning(f"k<2 invalid, using k=2."); k = 2
    try:
        kmeans = KMeans(n_clusters=k, init='k-means++', n_init=10, random_state=42, verbose=0) # Added verbose=0
        kmeans.fit(scaled_data)
        labels = kmeans.labels_
        logging.info(f"K-Means fitting complete. Inertia: {kmeans.inertia_:.2f}")
    except Exception as e: logging.error(f"K-Means error: {e}", exc_info=True); return results

    df_segmented = df.copy()
    # Align index only if necessary (if NaNs were dropped during cleaning/preprocessing)
    if not df_segmented.index.equals(cluster_data.index):
         logging.warning("Index mismatch detected. Realigning segmented DF.")
         common_index = df_segmented.index.intersection(cluster_data.index)
         df_segmented = df_segmented.loc[common_index]
         # Ensure labels match the potentially reduced df_segmented
         labels_df = pd.DataFrame({'Segment': labels}, index=cluster_data.index)
         labels = labels_df.loc[common_index, 'Segment'].values

    # Ensure lengths match before assignment
    if len(labels) == len(df_segmented):
        df_segmented['Segment'] = labels
        logging.info("Segment labels assigned.")
    else:
        logging.error(f"Length mismatch after potential reindexing: DF {len(df_segmented)}, Labels {len(labels)}. Cannot assign segments.")
        return results # Or handle differently

    # --- Calculate Metrics ---
    unique_labels = np.unique(labels)
    silhouette_avg = None
    if len(unique_labels) > 1:
        try:
            silhouette_avg = silhouette_score(scaled_data[df_segmented.index.isin(cluster_data.index)], labels) # Use corresponding scaled data
            results['kpi_data']['silhouette_score'] = round(silhouette_avg, 4)
            logging.info(f"Silhouette Score: {silhouette_avg:.4f}")
        except Exception as e: logging.warning(f"Could not calculate Silhouette Score: {e}")

    total_customers = len(df_segmented)
    results['kpi_data']['total_customers'] = total_customers
    results['kpi_data']['k_used'] = k

    # --- Prepare Data for Frontend ---
    # 1. Scatter Plot Data
    x_feat, y_feat, id_col = 'Annual Income (in USD)', 'Spending Score (1-100)', 'Customer ID'
    scatter_cols = [id_col, x_feat, y_feat, 'Segment']
    if all(col in df_segmented.columns for col in scatter_cols):
        results['scatter_data'] = df_segmented[scatter_cols].rename(columns={
            x_feat: 'x', y_feat: 'y', id_col: 'id', 'Segment': 'segment'
        }).to_dict(orient='records')
        logging.info(f"Prepared scatter plot data using '{x_feat}' and '{y_feat}'.")
    else: logging.warning(f"Scatter plot columns missing: Need {scatter_cols}")

    # 2. Segment Distribution
    segment_counts = df_segmented['Segment'].value_counts().sort_index()
    if not segment_counts.empty and total_customers > 0:
         results['segment_distribution']['labels'] = [f"Segment {i}" for i in segment_counts.index]
         results['segment_distribution']['values'] = segment_counts.values.tolist()
         results['segment_distribution']['percentages'] = (segment_counts / total_customers * 100).round(1).values.tolist()
         # Find largest segment
         largest_idx = segment_counts.idxmax()
         largest_count = segment_counts.max()
         largest_perc = results['segment_distribution']['percentages'][segment_counts.index.get_loc(largest_idx)]
         results['kpi_data']['largest_segment'] = {'label': f"Segment {largest_idx}", 'count': int(largest_count), 'percentage': largest_perc }
         logging.info(f"Largest segment found: {results['kpi_data']['largest_segment']}")

    # 3. Segment Profiles
    profile_list = []
    if 'Segment' in df_segmented.columns: # Check if segments were assigned
        grouped = df_segmented.groupby('Segment')
        for segment_label, segment_df in grouped:
            profile = {'segment_label': f"Segment {segment_label}"}
            profile['customer_count'] = len(segment_df)
            profile['customer_percentage'] = round((len(segment_df) / total_customers) * 100, 1) if total_customers > 0 else 0

            # Calculate averages
            for feat in PROFILING_NUMERIC_FEATURES:
                if feat in segment_df.columns:
                    profile[f"avg_{feat.lower().replace(' (in usd)', '').replace(' (1-100)', '').replace(' (per month)', '').replace(' ', '_')}"] = round(segment_df[feat].mean(), 1)

            # Calculate distributions
            for feat in PROFILING_CATEGORICAL_FEATURES:
                 if feat in segment_df.columns:
                     # Calculate normalized value counts, excluding empty strings, take top 2
                     valid_data = segment_df[feat][segment_df[feat] != '']
                     if not valid_data.empty:
                         top_cats = valid_data.value_counts(normalize=True).head(2)
                         profile[f"dist_{feat.lower().replace(' ', '_')}"] = {k: f"{v:.1%}" for k, v in top_cats.to_dict().items()}
                     else:
                         profile[f"dist_{feat.lower().replace(' ', '_')}"] = {} # Empty dict if no valid data

            # --- Assign Persona Name using Python helper ---
            profile['persona_name'] = get_python_persona_name(profile)
            # --- End Persona Name ---

            profile_list.append(profile)
        results['segment_profiles'] = profile_list
        logging.info("Calculated segment profiles.")
    else:
        logging.warning("Segment column not found, cannot calculate profiles.")


    logging.info(f"--- Segmentation complete ---")
    return results