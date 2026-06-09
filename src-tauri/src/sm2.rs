/// SM-2 Spaced Repetition Algorithm
///
/// Based on SuperMemo SM-2 algorithm by Piotr Wozniak.
/// Quality: 0-5 (0=blackout, 3=correct with difficulty, 5=perfect)
///
/// Returns (new_interval_days, new_ease_factor)
pub fn sm2(ease_factor: f64, interval: i32, repetition: i32, quality: i32) -> (i32, f64) {
    let q = quality as f64;

    // New ease factor — clamp minimum at 1.3
    let new_ef = (ease_factor + (0.1 - (5.0 - q) * (0.08 + (5.0 - q) * 0.02))).max(1.3);

    if quality < 3 {
        // Incorrect response — reset interval but keep ease factor
        (1, new_ef)
    } else {
        let new_interval = match repetition {
            0 => 1,
            1 => 6,
            _ => (interval as f64 * ease_factor).round() as i32,
        };
        (new_interval, new_ef)
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn test_sm2_first_review_perfect() {
        let (interval, ef) = sm2(2.5, 1, 0, 5);
        assert_eq!(interval, 1);
        assert!(ef > 2.5);
    }

    #[test]
    fn test_sm2_second_review() {
        let (interval, _ef) = sm2(2.5, 1, 1, 4);
        assert_eq!(interval, 6);
    }

    #[test]
    fn test_sm2_incorrect_resets() {
        let (interval, ef) = sm2(2.5, 10, 5, 0);
        assert_eq!(interval, 1);
        assert!(ef < 2.5);
    }
}
