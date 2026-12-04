// Interview questions for data and AI roles. Written by hand; keep answers short, practical and original.
import type { InterviewRole } from "./types";

export const DATA: InterviewRole[] = [
  {
    slug: "data-analyst",
    title: "Data Analyst",
    field: "Data & AI",
    query: "data analyst",
    intro:
      "Data analyst interviews almost always include a SQL test, questions on Excel and a dashboard tool such as Power BI or Tableau, and a business case where you turn numbers into a clear recommendation.",
    skills: ["SQL", "Excel", "Power BI", "Tableau", "Python", "Statistics", "Data analysis", "Looker"],
    tips: [
      "Practise SQL joins, GROUP BY, window functions and CTEs until you can write them without looking anything up.",
      "Bring a dashboard or analysis you made with public data, and explain the decision it would support.",
      "Always finish an answer with the so-what: what should the business do because of this number?",
    ],
    questions: [
      { kind: "Technical", q: "What is the difference between INNER JOIN and LEFT JOIN?", a: "An INNER JOIN returns only rows that match in both tables. A LEFT JOIN returns every row from the left table, with matching data from the right table or NULL where there is no match. Use LEFT JOIN when you need to keep all customers, for example, even those with no orders." },
      { kind: "Technical", q: "How do you find the second highest salary in a table?", a: "One clear way is a window function: rank salaries with DENSE_RANK() OVER (ORDER BY salary DESC) in a subquery or CTE and select the rows where the rank is 2. DENSE_RANK handles ties correctly. A simpler alternative is SELECT MAX(salary) FROM employees WHERE salary < (SELECT MAX(salary) FROM employees)." },
      { kind: "Technical", q: "What is the difference between WHERE and HAVING?", a: "WHERE filters rows before they are grouped; HAVING filters groups after aggregation. For example, WHERE country = 'India' keeps only Indian orders, while HAVING SUM(amount) > 10000 keeps only customers whose total is above 10,000." },
      { kind: "Technical", q: "How do you clean a messy dataset?", a: "Check its shape and types, remove exact duplicates, handle missing values (drop, fill or flag them depending on why they are missing), fix inconsistent text such as city spellings and date formats, check outliers against business sense, and document every step so the work can be repeated." },
      { kind: "Technical", q: "Mean or median: which would you report for salaries?", a: "Usually the median, because a few very high salaries pull the mean up and make it unrepresentative. The mean suits data that is roughly symmetric without extreme values. Showing both, or the distribution, is even better." },
      { kind: "Technical", q: "What makes a good dashboard?", a: "It answers a few specific questions for a named audience, puts the most important number at the top left, uses simple chart types (bars and lines over pies), keeps colours consistent and meaningful, shows comparisons such as target or last period, and loads quickly. If nobody acts on it, it is decoration." },
      { kind: "Technical", q: "What is a VLOOKUP, and what would you use instead?", a: "VLOOKUP finds a value in the first column of a range and returns a value from another column in that row. It breaks if columns are inserted and cannot look left. XLOOKUP, or INDEX with MATCH, is more flexible and safer." },
      { kind: "Technical", q: "What is correlation, and why is it not causation?", a: "Correlation measures how strongly two variables move together, from -1 to 1. It does not prove one causes the other: both may be driven by a third factor, as ice cream sales and sunburn are both driven by hot weather. To show cause you need an experiment such as an A/B test or careful causal methods." },
      { kind: "Behavioural", q: "Tell me about an analysis that changed a decision.", a: "Describe the business question, the data you used, one surprising finding, how you presented it (one clear chart beats ten), and the decision that followed with its result. Interviewers want to see impact, not only technique." },
      { kind: "Scenario", q: "Sales dropped 20% last week. How would you investigate?", a: "First check the data is right: tracking changes, missing loads, a holiday. Then break the drop down by region, product, channel, new versus returning customers and device to find where it is concentrated. Compare with the same week last year and recent changes such as prices, releases or campaigns, then share the likely cause and what to check next." },
    ],
  },
  {
    slug: "data-scientist",
    title: "Data Scientist",
    field: "Data & AI",
    query: "data scientist",
    intro:
      "Data scientist interviews cover statistics, machine learning, coding in Python and SQL, and product sense: choosing the right metric, designing experiments and explaining results to non-experts.",
    skills: ["Python", "SQL", "Statistics", "Machine learning", "R", "Data analysis", "PyTorch", "Spark"],
    tips: [
      "Revise statistics basics: distributions, p-values, confidence intervals and A/B test design.",
      "For every model you mention, know why you chose it, how you evaluated it and what it was used for.",
      "Practise explaining a model's result to a manager in two sentences without jargon.",
    ],
    questions: [
      { kind: "Technical", q: "Explain the bias-variance trade-off.", a: "Bias is error from a model that is too simple and misses real patterns (underfitting). Variance is error from a model that is too sensitive to the training data and learns noise (overfitting). Making a model more complex lowers bias but raises variance; the goal is the balance that performs best on new data, found with validation." },
      { kind: "Technical", q: "How do you prevent overfitting?", a: "Use more data, simpler models, regularisation such as L1 or L2, cross-validation to pick settings, early stopping, dropout in neural networks, and fewer but better features. Always judge the model on a held-out test set it has never seen." },
      { kind: "Technical", q: "What is a p-value?", a: "Assuming there is truly no effect, the p-value is the probability of seeing a result at least as extreme as the one observed. A small p-value, commonly below 0.05, suggests the data is unlikely under no effect. It is not the probability that the hypothesis is true, and it says nothing about how big or important the effect is." },
      { kind: "Technical", q: "How would you design an A/B test?", a: "Define one primary metric and a hypothesis, decide the smallest effect worth detecting, calculate the sample size needed, randomly split users, run for full weeks to cover weekday patterns, avoid peeking early, check that groups are balanced, then analyse with the planned test and report the effect with a confidence interval." },
      { kind: "Technical", q: "Precision or recall: which matters more?", a: "It depends on the cost of mistakes. Precision is how many flagged cases are truly positive; recall is how many true positives you catch. For fraud or disease screening, missing a case is costly, so recall matters more; for spam filtering, wrongly blocking a real email is costly, so precision matters more. F1 balances both." },
      { kind: "Technical", q: "How do you handle an imbalanced dataset?", a: "Use metrics that reflect the minority class such as precision, recall, F1 or PR-AUC rather than accuracy. Try class weights, resampling (undersampling the majority or oversampling the minority), adjusting the decision threshold, and collecting more examples of the rare class." },
      { kind: "Technical", q: "Explain how a random forest works.", a: "A random forest builds many decision trees, each on a random sample of rows and considering a random subset of features at each split, then averages their predictions (or takes a majority vote). The randomness makes the trees different, so their errors partly cancel out, giving a model that is accurate and less prone to overfitting than one tree." },
      { kind: "Technical", q: "How would you choose features for a model?", a: "Start with domain knowledge about what could drive the outcome, explore relationships with the target, remove leaking features that would not be known at prediction time, drop near-duplicates, and use model-based importance or regularisation to prune. Validate that each change improves held-out performance." },
      { kind: "Behavioural", q: "Tell me about a model that went into production.", a: "Explain the business problem, the data, the model and baseline it beat, how it was evaluated, how it was deployed and monitored, and the business result. If it failed or was dropped, say why and what you learned; that is still a strong answer." },
      { kind: "Scenario", q: "A product manager asks if a new feature increased engagement. How do you answer?", a: "Ask what engagement means and agree on one metric. If there was an A/B test, analyse it. If not, compare similar users before and after with care, look at a control group of users who did not get the feature, and watch for seasonality and novelty effects. Give an honest answer with the level of confidence, not just a yes." },
    ],
  },
  {
    slug: "machine-learning-engineer",
    title: "Machine Learning Engineer",
    field: "Data & AI",
    query: "machine learning",
    intro:
      "Machine learning engineer interviews blend software engineering with ML: coding, model training and evaluation, deploying and monitoring models, and increasingly working with large language models.",
    skills: ["Python", "Machine learning", "PyTorch", "TensorFlow", "MLOps", "LLMs", "Docker", "Kubernetes"],
    tips: [
      "Expect a normal coding round as well as ML questions; do not skip data structures practice.",
      "Know how a model gets from a notebook to production: packaging, serving, monitoring and retraining.",
      "If the role touches LLMs, be ready to discuss retrieval, evaluation and cost.",
    ],
    questions: [
      { kind: "Technical", q: "How do you deploy a machine learning model?", a: "Package the trained model with its preprocessing code and pinned library versions, often in a container. Serve it behind an API for real-time predictions or run it as a batch job, with versioning so you can roll back. Log inputs and outputs, monitor latency, errors and prediction quality, and keep the training pipeline reproducible." },
      { kind: "Technical", q: "What is data drift and how do you detect it?", a: "Data drift is when the data the model sees in production changes from the training data, for example new user groups or a changed form. Detect it by comparing feature distributions over time with statistical tests or measures like PSI, and by tracking model accuracy when labels arrive. Retrain or adjust when drift hurts results." },
      { kind: "Technical", q: "Explain gradient descent.", a: "Gradient descent trains a model by repeatedly nudging its weights in the direction that most reduces the loss, using the gradient. The learning rate sets the step size: too big and it overshoots, too small and it is slow. Mini-batch versions use small chunks of data per step, and optimisers like Adam adapt the step size per weight." },
      { kind: "Technical", q: "How would you speed up model inference?", a: "Use a smaller or distilled model, quantise weights to lower precision, batch requests, cache frequent results, export to an optimised runtime such as ONNX Runtime or TensorRT, and run on suitable hardware. Measure accuracy after each change." },
      { kind: "Technical", q: "What is retrieval-augmented generation (RAG)?", a: "RAG improves a language model's answers by first finding relevant documents, usually by embedding text and searching a vector index, then adding them to the prompt. It keeps answers grounded in current, private data without retraining. Quality depends on chunking, search and evaluating answers against known questions." },
      { kind: "Technical", q: "How do you evaluate an LLM feature?", a: "Build a test set of real example inputs with expected outputs or rubrics, measure accuracy, faithfulness to sources, safety and format, using human review plus automated checks. Track cost and latency too, and re-run the set on every prompt or model change, as you would unit tests." },
      { kind: "Technical", q: "What is the difference between batch and online learning?", a: "Batch learning trains on a fixed dataset, then deploys a frozen model that is retrained on a schedule. Online learning updates the model continuously as new data arrives, which adapts faster but is harder to monitor and can be pushed off course by bad data." },
      { kind: "Technical", q: "What is a feature store and why use one?", a: "A feature store keeps computed features in one place for both training and serving, so the same definitions are used offline and online. It prevents training-serving skew, avoids teams recomputing the same features and keeps point-in-time correct history for training." },
      { kind: "Behavioural", q: "Tell me about an ML system you improved.", a: "Give the starting point with numbers, what you changed (data, features, model, serving), how you tested that it was better, and the impact on users or cost. Mention collaboration with data scientists, engineers or product people." },
      { kind: "Scenario", q: "Model accuracy dropped in production last week. How do you investigate?", a: "Check the data pipeline first: missing features, changed formats or a broken upstream source. Compare recent input distributions to training data, look at which segments got worse, and check for recent deploys of model or code. Roll back if needed, then fix data or retrain and add monitoring that would have caught it sooner." },
    ],
  },
];
