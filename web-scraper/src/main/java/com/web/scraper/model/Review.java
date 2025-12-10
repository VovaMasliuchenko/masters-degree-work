package com.web.scraper.model;

import com.fasterxml.jackson.annotation.JsonBackReference;
import jakarta.persistence.*;

@Entity
@Table(name = "reviews")
public class Review {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    @Column(name = "review_id")
    private Long id;

    @Column(name = "review_text", columnDefinition = "TEXT")
    private String reviewText;

    @Column(name = "aspect_quality")
    private Double aspectQuality;

    @Column(name = "aspect_delivery")
    private Double aspectDelivery;

    @Column(name = "aspect_price")
    private Double aspectPrice;

    @Column(name = "aspect_durability")
    private Double aspectDurability;

    @Column(name = "aspect_usability")
    private Double aspectUsability;

    @Column(name = "general_sentiment")
    private Double generalSentiment;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "product_id", nullable = false)
    @JsonBackReference
    private Product product;

    public Review() {
    }

    public Review(String reviewText, Product product) {
        this.reviewText = reviewText;
        this.product = product;
    }

    public Long getId() {
        return id;
    }

    public void setId(Long id) {
        this.id = id;
    }

    public String getReviewText() {
        return reviewText;
    }

    public void setReviewText(String reviewText) {
        this.reviewText = reviewText;
    }

    public Double getAspectQuality() {
        return aspectQuality;
    }

    public void setAspectQuality(Double aspectQuality) {
        this.aspectQuality = aspectQuality;
    }

    public Double getAspectDelivery() {
        return aspectDelivery;
    }

    public void setAspectDelivery(Double aspectDelivery) {
        this.aspectDelivery = aspectDelivery;
    }

    public Double getAspectPrice() {
        return aspectPrice;
    }

    public void setAspectPrice(Double aspectPrice) {
        this.aspectPrice = aspectPrice;
    }

    public Double getAspectDurability() {
        return aspectDurability;
    }

    public void setAspectDurability(Double aspectDurability) {
        this.aspectDurability = aspectDurability;
    }

    public Double getAspectUsability() {
        return aspectUsability;
    }

    public void setAspectUsability(Double aspectUsability) {
        this.aspectUsability = aspectUsability;
    }

    public Double getGeneralSentiment() {
        return generalSentiment;
    }

    public void setGeneralSentiment(Double generalSentiment) {
        this.generalSentiment = generalSentiment;
    }

    public Product getProduct() {
        return product;
    }

    public void setProduct(Product product) {
        this.product = product;
    }
}