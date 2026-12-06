CREATE TABLE IF NOT EXISTS news_articles (
  id CHAR(36) PRIMARY KEY,
  title VARCHAR(180) NOT NULL,
  summary VARCHAR(320) NOT NULL,
  content TEXT NOT NULL,
  image VARCHAR(500) NULL,
  product_id CHAR(36) NULL,
  starts_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  publish_until DATETIME NULL,
  hide_when_out_of_stock BOOLEAN NOT NULL DEFAULT FALSE,
  active BOOLEAN NOT NULL DEFAULT TRUE,
  author_id CHAR(36) NOT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT fk_news_product FOREIGN KEY (product_id) REFERENCES products(id) ON DELETE SET NULL,
  CONSTRAINT fk_news_author FOREIGN KEY (author_id) REFERENCES users(id),
  INDEX idx_news_publication (active, starts_at, publish_until)
);
