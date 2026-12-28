# 校验文件 / Verify files

在下载并解压的源码根目录执行以下命令。使用原始文件字节，Git 自动转换换行可能导致摘要不一致。

Run at the root of the extracted source archive. Line-ending conversion changes file hashes.

~~~sh
sha256sum -c SHA256SUMS
~~~

Windows PowerShell

~~~powershell
Get-Content SHA256SUMS | ForEach-Object {
    $digest, $file = $_ -split '  ', 2
    if ((Get-FileHash -Algorithm SHA256 -LiteralPath $file -ErrorAction Stop).Hash -ne $digest) { throw $file }
}
~~~

清单覆盖列出的文件，不包含自身。请通过可信渠道核对发布的清单摘要。单独核对同一下载包中的文件和清单无法确认发布者身份。

Compare the manifest hash with a trusted reference. This check covers listed files only and does not authenticate the publisher or detect extra files. No release signing key is distributed here.
