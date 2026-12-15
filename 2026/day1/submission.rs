use std::collections::HashMap;

fn main() {
    let content = include_str!("input.txt");

    let numbers: Vec<u32> = content
        .split_whitespace()
        .map(|s| s.parse().expect("ERROR during type casting to an integer!"))
        .collect();

    let mut counts: HashMap<u32, u32> = HashMap::new();
    for (_i, &x) in numbers.iter().enumerate() {
        let count = counts.entry(x).or_insert(0);
        *count += 1;
    }

    let mut pairs: Vec<(u32, u32)> = counts.into_iter().collect();
    pairs.sort_by_key(|item| std::cmp::Reverse(item.1));
    pairs.reverse(); // part 2
    pairs.truncate(3);
    let top_keys: Vec<u32> = pairs.into_iter().map(|(key, _)| key).collect();
    let multiplied: u32 = top_keys.iter().product();
    println!("{:?}", multiplied);
}
