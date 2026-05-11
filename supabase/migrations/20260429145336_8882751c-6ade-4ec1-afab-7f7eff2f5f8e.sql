
-- Refresh GRENKE listino with full data from official tables
DELETE FROM public.dottore_rental_rates WHERE listino = 'GRENKE';

INSERT INTO public.dottore_rental_rates
(model_code, configuration, duration_months, mono_copies_included, color_copies_included, monthly_fee, vendor_compensation, listino, min_cost_per_copy_mono, min_cost_per_copy_color, is_active, source_file)
VALUES
-- ============ STAMPANTE ============
-- WF-M5399 BASE (standard) - mono only, min 0.017
('WF-M5399','standard',36, 500, 0, 31, 197,'GRENKE',0.017,NULL,true,'GRENKE_listino_2026'),
('WF-M5399','standard',36,1000, 0, 41, 346,'GRENKE',0.017,NULL,true,'GRENKE_listino_2026'),
('WF-M5399','standard',36,2000, 0, 47, 435,'GRENKE',0.017,NULL,true,'GRENKE_listino_2026'),
('WF-M5399','standard',36,3000, 0, 57, 585,'GRENKE',0.017,NULL,true,'GRENKE_listino_2026'),
('WF-M5399','standard',60, 500, 0, 24, 239,'GRENKE',0.017,NULL,true,'GRENKE_listino_2026'),
('WF-M5399','standard',60,1000, 0, 35, 470,'GRENKE',0.017,NULL,true,'GRENKE_listino_2026'),
('WF-M5399','standard',60,2000, 0, 42, 617,'GRENKE',0.017,NULL,true,'GRENKE_listino_2026'),
('WF-M5399','standard',60,3000, 0, 53, 848,'GRENKE',0.017,NULL,true,'GRENKE_listino_2026'),
-- WF-M5399 MEDIUM
('WF-M5399','medium',36, 500, 0, 37, 222,'GRENKE',0.017,NULL,true,'GRENKE_listino_2026'),
('WF-M5399','medium',36,1000, 0, 46, 357,'GRENKE',0.017,NULL,true,'GRENKE_listino_2026'),
('WF-M5399','medium',36,2000, 0, 53, 462,'GRENKE',0.017,NULL,true,'GRENKE_listino_2026'),
('WF-M5399','medium',36,3000, 0, 63, 611,'GRENKE',0.017,NULL,true,'GRENKE_listino_2026'),
('WF-M5399','medium',60, 500, 0, 28, 260,'GRENKE',0.017,NULL,true,'GRENKE_listino_2026'),
('WF-M5399','medium',60,1000, 0, 38, 470,'GRENKE',0.017,NULL,true,'GRENKE_listino_2026'),
('WF-M5399','medium',60,2000, 0, 46, 638,'GRENKE',0.017,NULL,true,'GRENKE_listino_2026'),
('WF-M5399','medium',60,3000, 0, 56, 822,'GRENKE',0.017,NULL,true,'GRENKE_listino_2026'),
-- WF-M5399 FULL
('WF-M5399','full',36, 500, 0, 46, 258,'GRENKE',0.017,NULL,true,'GRENKE_listino_2026'),
('WF-M5399','full',36,1000, 0, 56, 408,'GRENKE',0.017,NULL,true,'GRENKE_listino_2026'),
('WF-M5399','full',36,2000, 0, 62, 497,'GRENKE',0.017,NULL,true,'GRENKE_listino_2026'),
('WF-M5399','full',36,3000, 0, 72, 646,'GRENKE',0.017,NULL,true,'GRENKE_listino_2026'),
('WF-M5399','full',60, 500, 0, 34, 287,'GRENKE',0.017,NULL,true,'GRENKE_listino_2026'),
('WF-M5399','full',60,1000, 0, 44, 497,'GRENKE',0.017,NULL,true,'GRENKE_listino_2026'),
('WF-M5399','full',60,2000, 0, 52, 665,'GRENKE',0.017,NULL,true,'GRENKE_listino_2026'),
('WF-M5399','full',60,3000, 0, 62, 943,'GRENKE',0.017,NULL,true,'GRENKE_listino_2026'),

-- EP-C800 BASE (color, min 0.007/0.070)
('EP-C800','standard',36, 500, 50, 38, 205,'GRENKE',0.007,0.070,true,'GRENKE_listino_2026'),
('EP-C800','standard',36,1000,100, 46, 324,'GRENKE',0.007,0.070,true,'GRENKE_listino_2026'),
('EP-C800','standard',36,2000,200, 62, 563,'GRENKE',0.007,0.070,true,'GRENKE_listino_2026'),
('EP-C800','standard',36,3000,300, 78, 802,'GRENKE',0.007,0.070,true,'GRENKE_listino_2026'),
('EP-C800','standard',60, 500, 50, 28, 227,'GRENKE',0.007,0.070,true,'GRENKE_listino_2026'),
('EP-C800','standard',60,1000,100, 37, 416,'GRENKE',0.007,0.070,true,'GRENKE_listino_2026'),
('EP-C800','standard',60,2000,200, 54, 773,'GRENKE',0.007,0.070,true,'GRENKE_listino_2026'),
('EP-C800','standard',60,3000,300, 70,1352,'GRENKE',0.007,0.070,true,'GRENKE_listino_2026'),
-- EP-C800 MEDIUM
('EP-C800','medium',36, 500, 50, 46, 242,'GRENKE',0.007,0.070,true,'GRENKE_listino_2026'),
('EP-C800','medium',36,1000,100, 54, 361,'GRENKE',0.007,0.070,true,'GRENKE_listino_2026'),
('EP-C800','medium',36,2000,200, 70, 600,'GRENKE',0.007,0.070,true,'GRENKE_listino_2026'),
('EP-C800','medium',36,3000,300, 85, 858,'GRENKE',0.007,0.070,true,'GRENKE_listino_2026'),
('EP-C800','medium',60, 500, 50, 33, 249,'GRENKE',0.007,0.070,true,'GRENKE_listino_2026'),
('EP-C800','medium',60,1000,100, 42, 438,'GRENKE',0.007,0.070,true,'GRENKE_listino_2026'),
('EP-C800','medium',60,2000,200, 59, 795,'GRENKE',0.007,0.070,true,'GRENKE_listino_2026'),
('EP-C800','medium',60,3000,300, 75,1391,'GRENKE',0.007,0.070,true,'GRENKE_listino_2026'),
-- EP-C800 FULL
('EP-C800','full',36, 500, 50, 55, 277,'GRENKE',0.007,0.070,true,'GRENKE_listino_2026'),
('EP-C800','full',36,1000,100, 63, 396,'GRENKE',0.007,0.070,true,'GRENKE_listino_2026'),
('EP-C800','full',36,2000,200, 79, 635,'GRENKE',0.007,0.070,true,'GRENKE_listino_2026'),
('EP-C800','full',36,3000,300, 94, 897,'GRENKE',0.007,0.070,true,'GRENKE_listino_2026'),
('EP-C800','full',60, 500, 50, 39, 276,'GRENKE',0.007,0.070,true,'GRENKE_listino_2026'),
('EP-C800','full',60,1000,100, 48, 465,'GRENKE',0.007,0.070,true,'GRENKE_listino_2026'),
('EP-C800','full',60,2000,200, 65,1048,'GRENKE',0.007,0.070,true,'GRENKE_listino_2026'),
('EP-C800','full',60,3000,300, 81,1439,'GRENKE',0.007,0.070,true,'GRENKE_listino_2026'),

-- ============ MULTIFUNZIONI ============
-- WF-M5899 BASE (mono, min 0.017)
('WF-M5899','standard',36, 500, 0, 38, 231,'GRENKE',0.017,NULL,true,'GRENKE_listino_2026'),
('WF-M5899','standard',36,1000, 0, 47, 364,'GRENKE',0.017,NULL,true,'GRENKE_listino_2026'),
('WF-M5899','standard',36,2000, 0, 54, 469,'GRENKE',0.017,NULL,true,'GRENKE_listino_2026'),
('WF-M5899','standard',36,3000, 0, 64, 618,'GRENKE',0.017,NULL,true,'GRENKE_listino_2026'),
('WF-M5899','standard',60, 500, 0, 29, 273,'GRENKE',0.017,NULL,true,'GRENKE_listino_2026'),
('WF-M5899','standard',60,1000, 0, 39, 483,'GRENKE',0.017,NULL,true,'GRENKE_listino_2026'),
('WF-M5899','standard',60,2000, 0, 46, 630,'GRENKE',0.017,NULL,true,'GRENKE_listino_2026'),
('WF-M5899','standard',60,3000, 0, 57, 861,'GRENKE',0.017,NULL,true,'GRENKE_listino_2026'),
-- WF-M5899 MEDIUM
('WF-M5899','medium',36, 500, 0, 44, 257,'GRENKE',0.017,NULL,true,'GRENKE_listino_2026'),
('WF-M5899','medium',36,1000, 0, 53, 391,'GRENKE',0.017,NULL,true,'GRENKE_listino_2026'),
('WF-M5899','medium',36,2000, 0, 60, 495,'GRENKE',0.017,NULL,true,'GRENKE_listino_2026'),
('WF-M5899','medium',36,3000, 0, 70, 644,'GRENKE',0.017,NULL,true,'GRENKE_listino_2026'),
('WF-M5899','medium',60, 500, 0, 32, 273,'GRENKE',0.017,NULL,true,'GRENKE_listino_2026'),
('WF-M5899','medium',60,1000, 0, 43, 504,'GRENKE',0.017,NULL,true,'GRENKE_listino_2026'),
('WF-M5899','medium',60,2000, 0, 50, 651,'GRENKE',0.017,NULL,true,'GRENKE_listino_2026'),
('WF-M5899','medium',60,3000, 0, 61,1093,'GRENKE',0.017,NULL,true,'GRENKE_listino_2026'),
-- WF-M5899 FULL
('WF-M5899','full',36, 500, 0, 53, 292,'GRENKE',0.017,NULL,true,'GRENKE_listino_2026'),
('WF-M5899','full',36,1000, 0, 62, 426,'GRENKE',0.017,NULL,true,'GRENKE_listino_2026'),
('WF-M5899','full',36,2000, 0, 69, 530,'GRENKE',0.017,NULL,true,'GRENKE_listino_2026'),
('WF-M5899','full',36,3000, 0, 79, 680,'GRENKE',0.017,NULL,true,'GRENKE_listino_2026'),
('WF-M5899','full',60, 500, 0, 38, 300,'GRENKE',0.017,NULL,true,'GRENKE_listino_2026'),
('WF-M5899','full',60,1000, 0, 49, 531,'GRENKE',0.017,NULL,true,'GRENKE_listino_2026'),
('WF-M5899','full',60,2000, 0, 56, 678,'GRENKE',0.017,NULL,true,'GRENKE_listino_2026'),
('WF-M5899','full',60,3000, 0, 67,1141,'GRENKE',0.017,NULL,true,'GRENKE_listino_2026'),

-- EM-C800 BASE (color, min 0.007/0.070)
('EM-C800','standard',36, 500, 50, 39, 209,'GRENKE',0.007,0.070,true,'GRENKE_listino_2026'),
('EM-C800','standard',36,1000,100, 47, 328,'GRENKE',0.007,0.070,true,'GRENKE_listino_2026'),
('EM-C800','standard',36,2000,200, 63, 567,'GRENKE',0.007,0.070,true,'GRENKE_listino_2026'),
('EM-C800','standard',36,3000,300, 79, 806,'GRENKE',0.007,0.070,true,'GRENKE_listino_2026'),
('EM-C800','standard',60, 500, 50, 29, 237,'GRENKE',0.007,0.070,true,'GRENKE_listino_2026'),
('EM-C800','standard',60,1000,100, 37, 405,'GRENKE',0.007,0.070,true,'GRENKE_listino_2026'),
('EM-C800','standard',60,2000,200, 54, 762,'GRENKE',0.007,0.070,true,'GRENKE_listino_2026'),
('EM-C800','standard',60,3000,300, 71,1365,'GRENKE',0.007,0.070,true,'GRENKE_listino_2026'),
-- EM-C800 MEDIUM
('EM-C800','medium',36, 500, 50, 47, 245,'GRENKE',0.007,0.070,true,'GRENKE_listino_2026'),
('EM-C800','medium',36,1000,100, 55, 365,'GRENKE',0.007,0.070,true,'GRENKE_listino_2026'),
('EM-C800','medium',36,2000,200, 71, 604,'GRENKE',0.007,0.070,true,'GRENKE_listino_2026'),
('EM-C800','medium',36,3000,300, 86, 863,'GRENKE',0.007,0.070,true,'GRENKE_listino_2026'),
('EM-C800','medium',60, 500, 50, 34, 259,'GRENKE',0.007,0.070,true,'GRENKE_listino_2026'),
('EM-C800','medium',60,1000,100, 42, 427,'GRENKE',0.007,0.070,true,'GRENKE_listino_2026'),
('EM-C800','medium',60,2000,200, 59, 784,'GRENKE',0.007,0.070,true,'GRENKE_listino_2026'),
('EM-C800','medium',60,3000,300, 76,1405,'GRENKE',0.007,0.070,true,'GRENKE_listino_2026'),
-- EM-C800 FULL
('EM-C800','full',36, 500, 50, 56, 281,'GRENKE',0.007,0.070,true,'GRENKE_listino_2026'),
('EM-C800','full',36,1000,100, 64, 400,'GRENKE',0.007,0.070,true,'GRENKE_listino_2026'),
('EM-C800','full',36,2000,200, 80, 639,'GRENKE',0.007,0.070,true,'GRENKE_listino_2026'),
('EM-C800','full',36,3000,300, 95, 902,'GRENKE',0.007,0.070,true,'GRENKE_listino_2026'),
('EM-C800','full',60, 500, 50, 40, 256,'GRENKE',0.007,0.070,true,'GRENKE_listino_2026'),
('EM-C800','full',60,1000,100, 48, 454,'GRENKE',0.007,0.070,true,'GRENKE_listino_2026'),
('EM-C800','full',60,2000,200, 65,1037,'GRENKE',0.007,0.070,true,'GRENKE_listino_2026'),
('EM-C800','full',60,3000,300, 82,1453,'GRENKE',0.007,0.070,true,'GRENKE_listino_2026'),

-- EM-C8100 FULL only (color, min 0.008/0.076)
('EM-C8100','full',36, 500, 50, 78, 364,'GRENKE',0.008,0.076,true,'GRENKE_listino_2026'),
('EM-C8100','full',36,1000,100, 87, 534,'GRENKE',0.008,0.076,true,'GRENKE_listino_2026'),
('EM-C8100','full',36,2000,200,104, 795,'GRENKE',0.008,0.076,true,'GRENKE_listino_2026'),
('EM-C8100','full',36,3000,300,121,1055,'GRENKE',0.008,0.076,true,'GRENKE_listino_2026'),
('EM-C8100','full',60, 500, 50, 54, 523,'GRENKE',0.008,0.076,true,'GRENKE_listino_2026'),
('EM-C8100','full',60,1000,100, 64, 767,'GRENKE',0.008,0.076,true,'GRENKE_listino_2026'),
('EM-C8100','full',60,2000,200, 82,1208,'GRENKE',0.008,0.076,true,'GRENKE_listino_2026'),
('EM-C8100','full',60,3000,300,101,1673,'GRENKE',0.008,0.076,true,'GRENKE_listino_2026'),

-- EM-C8101 FULL only
('EM-C8101','full',36, 500, 50,107, 538,'GRENKE',0.008,0.076,true,'GRENKE_listino_2026'),
('EM-C8101','full',36,1000,100,115, 661,'GRENKE',0.008,0.076,true,'GRENKE_listino_2026'),
('EM-C8101','full',36,2000,200,132, 921,'GRENKE',0.008,0.076,true,'GRENKE_listino_2026'),
('EM-C8101','full',36,3000,300,150,1197,'GRENKE',0.008,0.076,true,'GRENKE_listino_2026'),
('EM-C8101','full',60, 500, 50, 73, 685,'GRENKE',0.008,0.076,true,'GRENKE_listino_2026'),
('EM-C8101','full',60,1000,100, 82, 905,'GRENKE',0.008,0.076,true,'GRENKE_listino_2026'),
('EM-C8101','full',60,2000,200,101,1370,'GRENKE',0.008,0.076,true,'GRENKE_listino_2026'),
('EM-C8101','full',60,3000,300,119,1862,'GRENKE',0.008,0.076,true,'GRENKE_listino_2026');
