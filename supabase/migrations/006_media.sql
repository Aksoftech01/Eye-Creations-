insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types) values
('originals','originals',false,5242880,array['application/octet-stream']),
('catalogue','catalogue',true,6291456,array['image/webp']);
